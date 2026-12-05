/**
 * @module
 * Contract tests for step-up: which methods an account is offered, the mailed code an account with
 * no password passes with, and what the re-minted session claims (`amr`). The password path's own
 * session behaviour (cookie tiers, the failed re-mint) stays in `api.contract.test.ts`.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { api, bearerForCookie } from '@tests/http';
import { freezeDate, advanceDate } from '@tests/clock';
import { createUser, userRepository, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { reauthWindowSeconds } from '@kernel/config';
import { sessionModel } from '../../model';
import { mintSession } from '../factories';
import { bearerIn, claimedAmr } from './support';

/** Every queued mail, newest last — what the recipient would read. */
const mockOutbox: { template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn((_envelope: unknown, template: string, data: Record<string, unknown>) => {
        mockOutbox.push({ template, data });
        return Promise.resolve();
    })
}));
import { emptyFileSandbox } from '@tests/file-sandbox';
import { settleInlineExports } from '../../services/export';

setupTestDb();

// A requested export is built in the background and written to the sandbox: wait, then sweep.
afterEach(() => settleInlineExports().then(emptyFileSandbox));

/**
 * A mailed code is offered only where mail reaches a person (`mailDelivers`): the suite's default
 * `log` drops it, the `outbox` keeps it. `enqueueEmail` is mocked below, so nothing is sent.
 */
beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
});

beforeEach(() => {
    mockOutbox.length = 0;
});

afterEach(() => jest.useRealTimers());

/** The code the last step-up mail carried. */
const mailedCode = (): string =>
    String(mockOutbox.findLast(({ template }) => template === 'account.reauth-code')?.data.code);

/**
 * A session whose login proved `amr`, for an account that has (or has not) a password — the shape
 * an OAuth callback leaves behind, without a provider round trip.
 *
 * @param amr - what the login proved
 * @param withPassword - false for an account made through a provider
 */
const sessionFor = async (amr: string[], withPassword: boolean) => {
    const user = withPassword
        ? await createUser({ verifiedAt: new Date() })
        : await userRepository.create({
              username: 'oauthonly',
              email: 'oauth@example.com',
              verifiedAt: new Date()
          });
    const { bearer, cookie } = await mintSession(user.id, { amr });
    return { user, bearer, jwtCookie: cookie };
};

/** Ask for a code, then spend it. */
const reauthByEmail = async (bearer: string) => {
    await api().post('/account/reauth/methods/email/send').set('Authorization', bearer).send();
    return api()
        .post('/account/reauth')
        .set('Authorization', bearer)
        .send({ method: 'email', code: mailedCode() });
};

describe('GET /account/reauth', () => {
    it('offers the password to an account that has one', async () => {
        const { bearer } = await sessionFor(['pwd'], true);

        const response = await api().get('/account/reauth').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ methods: ['password'] });
    });

    it('offers the mailed code to an account with no password', async () => {
        const { bearer } = await sessionFor(['google'], false);

        const response = await api().get('/account/reauth').set('Authorization', bearer);

        expect(response.body).toEqual({ methods: ['email'] });
    });

    it('offers nothing to an account with no password and no verified address', async () => {
        const user = await userRepository.create({
            username: 'nobody',
            email: 'nobody@example.com'
        });
        const { bearer } = await mintSession(user.id, { amr: ['google'] });

        const response = await api().get('/account/reauth').set('Authorization', bearer);

        expect(response.body).toEqual({ methods: [] });
    });
});

describe('POST /account/reauth/methods/email/send', () => {
    it('mails the code and says where it went', async () => {
        const { bearer } = await sessionFor(['google'], false);

        const response = await api()
            .post('/account/reauth/methods/email/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({ method: 'email', sentTo: 'o***h@example.com' });
        expect(mailedCode()).toMatch(/^\d{6}$/);
    });

    it('refuses an account that has a password', async () => {
        const { bearer } = await sessionFor(['pwd'], true);

        const response = await api()
            .post('/account/reauth/methods/email/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(422);
        expect(mockOutbox).toHaveLength(0);
    });

    it('answers 429 with a countdown inside the cooldown', async () => {
        const { bearer } = await sessionFor(['google'], false);
        await api().post('/account/reauth/methods/email/send').set('Authorization', bearer).send();

        const response = await api()
            .post('/account/reauth/methods/email/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(429);
        expect(mockOutbox).toHaveLength(1);
    });

    it('refuses a method that does not exist', async () => {
        const { bearer } = await sessionFor(['google'], false);

        const response = await api()
            .post('/account/reauth/methods/sms/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(422);
    });
});

describe('POST /account/reauth with a mailed code', () => {
    it('accepts the code typed with a dash in the middle', async () => {
        const { bearer } = await sessionFor(['google'], false);
        await api().post('/account/reauth/methods/email/send').set('Authorization', bearer).send();
        const code = mailedCode();

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'email', code: `${code.slice(0, 3)}-${code.slice(3)}` });

        expect(response.status).toBe(200);
    });

    it('re-mints the session claiming only `email`, not what the login proved', async () => {
        const { user, bearer } = await sessionFor(['google'], false);

        const response = await reauthByEmail(bearer);

        expect(response.status).toBe(200);
        expect(await claimedAmr(response, user.id)).toEqual(['email']);
    });

    it('spends the code: the same one cannot pass twice', async () => {
        const { bearer } = await sessionFor(['google'], false);
        const first = await reauthByEmail(bearer);

        /**
         * The re-proof replaced the session, so the replay carries the one it handed back: in
         * `cookie` mode the old id is gone, and the refusal under test is the code's, not a 401.
         */
        const replay = await api()
            .post('/account/reauth')
            .set('Authorization', bearerIn(first))
            .send({ method: 'email', code: mailedCode() });

        expect(replay.status).toBe(422);
    });

    it('refuses a wrong code with a 422, never a 401', async () => {
        const { bearer } = await sessionFor(['google'], false);
        await api().post('/account/reauth/methods/email/send').set('Authorization', bearer).send();

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'email', code: '000000' === mailedCode() ? '111111' : '000000' });

        expect(response.status).toBe(422);
    });

    it('burns the code after five wrong guesses, so the right one no longer passes', async () => {
        const { bearer } = await sessionFor(['google'], false);
        await api().post('/account/reauth/methods/email/send').set('Authorization', bearer).send();
        const wrong = '000000' === mailedCode() ? '111111' : '000000';
        for (let attempt = 0; attempt < 5; attempt++)
            await api()
                .post('/account/reauth')
                .set('Authorization', bearer)
                .send({ method: 'email', code: wrong });

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'email', code: mailedCode() });

        expect(response.status).toBe(422);
    });

    it('refuses a code when nothing was sent', async () => {
        const { bearer } = await sessionFor(['google'], false);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'email', code: '123456' });

        expect(response.status).toBe(422);
    });

    it('refuses an account that has a password, however right the code', async () => {
        const { bearer } = await sessionFor(['pwd'], true);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'email', code: '123456' });

        expect(response.status).toBe(422);
    });

    it('lets a stale session with no password get fresh again', async () => {
        freezeDate();
        const { jwtCookie } = await sessionFor(['google'], false);
        advanceDate((reauthWindowSeconds('sensitive') + 1) * 1000);
        const staleBearer = await bearerForCookie(jwtCookie);
        const blocked = await api()
            .post('/account/export')
            .set('Authorization', staleBearer)
            .send();
        expect(blocked.status).toBe(401);

        const fresh = await reauthByEmail(staleBearer);
        const allowed = await api()
            .post('/account/export')
            .set('Authorization', bearerIn(fresh))
            .send();

        // 202: asking is what a fresh session unlocks; the build runs behind it.
        expect(allowed.status).toBe(202);
        await settleInlineExports();
    });

    it('asks a stale session to prove itself again before a download, too', async () => {
        freezeDate();
        const { jwtCookie } = await sessionFor(['pwd'], true);
        advanceDate((reauthWindowSeconds('sensitive') + 1) * 1000);
        const staleBearer = await bearerForCookie(jwtCookie);

        const response = await api().get('/account/export/file').set('Authorization', staleBearer);

        expect(response.status).toBe(401);
    });

    it('lets a stale session read the export status: it holds no personal data', async () => {
        freezeDate();
        const { bearer: freshBearer, jwtCookie } = await sessionFor(['pwd'], true);
        await api().post('/account/export').set('Authorization', freshBearer).send();
        await settleInlineExports();
        advanceDate((reauthWindowSeconds('sensitive') + 1) * 1000);
        const staleBearer = await bearerForCookie(jwtCookie);

        const response = await api().get('/account/export').set('Authorization', staleBearer);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('ready');
    });
});

describe('the step-up window', () => {
    it('is read per request, so a changed NODE_REAUTH_TIME_SENSITIVE moves the line', async () => {
        setEnvironment({ NODE_REAUTH_TIME_SENSITIVE: '60' });
        freezeDate();
        const { jwtCookie } = await sessionFor(['pwd'], true);
        advanceDate(61 * 1000);
        const staleBearer = await bearerForCookie(jwtCookie);

        const response = await api()
            .delete('/account/sessions')
            .set('Authorization', staleBearer)
            .send();

        expect(response.status).toBe(401);
        expect(response.body.errors[0].details).toEqual({ maxAge: 60 });
    });
});

describe('POST /account/reauth with a password', () => {
    it('refuses an account with no password by saying so, not "wrong password"', async () => {
        const { bearer } = await sessionFor(['google'], false);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'password', password: PLAIN_PASSWORD });

        expect(response.status).toBe(422);
        expect(JSON.stringify(response.body)).toMatch(/no password/i);
    });

    it('does NOT keep the second factor the login proved: a password-only re-auth earns `pwd` alone', async () => {
        const { user, bearer } = await sessionFor(['pwd', 'otp'], true);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'password', password: PLAIN_PASSWORD });

        expect(await claimedAmr(response, user.id)).toEqual(['pwd']);
    });

    it('rejects an untagged body', async () => {
        const { bearer } = await sessionFor(['pwd'], true);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ password: PLAIN_PASSWORD });

        expect(response.status).toBe(422);
    });
});

describe('POST /account/reauth by access token alone, in jwt mode', () => {
    it('continues the login’s session family and retires the refresh cookie it left behind', async () => {
        setEnvironment({ NODE_SESSION_MODE: 'jwt' });
        const { user, bearer, jwtCookie } = await sessionFor(['pwd'], true);
        const familiesBefore = await sessionModel.distinct('familyId', { userId: user._id });

        // The bearer only: no refresh cookie travels with this call.
        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({ method: 'password', password: PLAIN_PASSWORD });
        const oldCookie = await api().post('/account/refresh').set('Cookie', jwtCookie);

        expect(response.status).toBe(200);
        expect(await sessionModel.distinct('familyId', { userId: user._id })).toEqual(
            familiesBefore
        );
        expect(oldCookie.status).toBe(401);
    });
});
