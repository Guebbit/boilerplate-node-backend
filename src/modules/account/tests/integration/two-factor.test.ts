/**
 * Two-factor authentication end to end: enroll a device factor and a delivered one, log in through
 * the two-step challenge with either, remove one, disable the rest — driven through the real
 * Express app so routing, guards and serialization all run for real, the same reasoning
 * `tests/support/http.ts` gives for every suite that uses it.
 *
 * The one test that matters most is the bypass check at the bottom: if a challenge token can
 * authenticate a request on its own, nothing else here is worth anything.
 */

import { RememberTier } from '@types';
import { decodeJwt } from 'jose';
import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { setCookie } from '@tests/cookies';
import { forgetSessionEpoch } from '@tests/session-epoch';
import { getExpiryTime } from '@modules/account/session/config';
import { userRepository } from '@modules/users/tests/factories';
import { createUser, PLAIN_PASSWORD, REPLACEMENT_PASSWORD } from '@modules/users/tests/factories';
import { twoFactorService } from '@modules/account/services';
import { buildLoginChallenge } from '@modules/account/services/two-factor-challenge';
import { DELIVERED_CODE_MAX_ATTEMPTS } from '@modules/account/two-factor';
import { testCallerContext } from '@tests/callers';
import { mintSession, plantToken } from '../factories';
import { logger } from '@infrastructure/adapters/logger';
import { authTwoFactorSecretUnreadableTotal } from '@modules/account/metrics';

/**
 * Every mail the app queued, newest last.
 *
 * The only way to read a delivered code: it exists in the clear exactly once, in the message, and
 * the account stores nothing but its HMAC. Named `mock*` because `jest.mock` is hoisted above the
 * imports and may only close over identifiers with that prefix.
 */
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

setupTestDb();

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

/**
 * The digits from the most recent two-factor mail — what the recipient would type.
 * @throws {Error} when no two-factor mail was queued
 */
const mailedCode = (): string => {
    const mail = mockOutbox.findLast(({ template }) => template === 'account.two-factor-code');
    if (!mail) throw new Error('No two-factor code was mailed');
    return mail.data.code as string;
};

/**
 * A signed-in account whose address is VERIFIED, which is what the email factor requires.
 * `authenticateAs` defaults to a verified account (most callers want one usable end to end,
 * `PUT/PATCH /account`'s pending-email rules among the reasons), so this suite states the requirement
 * explicitly rather than depending on that default.
 */
const authenticateVerified = async () => {
    const user = await createUser({ verifiedAt: new Date(), email: 'ada@example.com' });
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });

    return { user, bearer: `Bearer ${login.body.token as string}` as const };
};

/**
 * A signed-in account whose address is NOT verified — the counterpart to
 * {@link authenticateVerified}, for the two cases in this suite that specifically exercise that
 * state. `authenticateAs` verifies by default, so this is the one place that opts out.
 */
const authenticateUnverified = async () => {
    const user = await createUser({ email: 'unverified@example.com' });
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });

    return { user, bearer: `Bearer ${login.body.token as string}` as const };
};

/** Enrolls and confirms the TOTP factor for an authenticated caller. */
const enrollTotp = async (bearer: string) => {
    const setup = await api()
        .post('/account/2fa/methods/totp/setup')
        .set('Authorization', bearer)
        .send();
    const { secret } = setup.body as { secret: string };

    const confirm = await api()
        .post('/account/2fa/methods/totp/confirm')
        .set('Authorization', bearer)
        .send({ code: await codeFor(secret, 0) });

    await forgetSessionEpoch(bearer);
    return { secret, backupCodes: (confirm.body.backupCodes ?? []) as string[] };
};

/**
 * Enrolls and confirms the email factor, reading the code back out of the outbox. `proof` is a
 * code from a factor already armed — a second factor needs one.
 */
const enrollEmail = async (bearer: string, proof?: string) => {
    await api()
        .post('/account/2fa/methods/email/setup')
        .set('Authorization', bearer)
        .send(proof ? { code: proof } : {});

    const confirm = await api()
        .post('/account/2fa/methods/email/confirm')
        .set('Authorization', bearer)
        .send({ code: mailedCode() });

    await forgetSessionEpoch(bearer);
    return { backupCodes: (confirm.body.backupCodes ?? []) as string[] };
};

/** Password step only — the half that answers with a challenge rather than a token. */
const startLogin = (email: string) =>
    api().post('/account/login').send({ email, password: PLAIN_PASSWORD });

/**
 * Mints a fresh, DB-backed MFA challenge for this user id, at the service level — the
 * `POST /account/login` password step's own half, without a login round trip. For suites that
 * need a NEW challenge per call, same reasoning `startLogin` gives at the HTTP level.
 */
const mintChallenge = (userId: string): Promise<string> =>
    userRepository
        .findByIdWithCredentials(userId)
        .then((user) => buildLoginChallenge(user!, ['pwd']))
        .then(({ challenge }) => challenge);

describe('status', () => {
    it('reports nothing armed, and both methods available, on a fresh verified account', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.status).toBe(200);
        expect(response.body.enabled).toBe(false);
        expect(response.body.methods).toEqual([]);
        expect(response.body.backupCodesRemaining).toBe(0);
        expect(
            (response.body.available as { method: string; enrollable: boolean }[]).map(
                ({ method, enrollable }) => [method, enrollable]
            )
        ).toEqual([
            ['totp', true],
            ['email', true]
        ]);
    });

    it('offers email as un-enrollable, with a reason, until the address is verified', async () => {
        const { bearer } = await authenticateUnverified();

        const response = await api().get('/account/2fa').set('Authorization', bearer).send();

        const email = (
            response.body.available as {
                method: string;
                enrollable: boolean;
                reason?: string;
            }[]
        ).find(({ method }) => method === 'email');
        expect(email?.enrollable).toBe(false);
        expect(email?.reason).toEqual(expect.any(String));
    });

    it('moves an armed method out of `available` and into `methods`', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.body.enabled).toBe(true);
        expect((response.body.methods as { method: string }[]).map((m) => m.method)).toEqual([
            'totp'
        ]);
        expect((response.body.available as { method: string }[]).map((m) => m.method)).toEqual([
            'email'
        ]);
        expect(response.body.backupCodesRemaining).toBe(10);
    });
});

describe('status while an enrollment is pending', () => {
    it('does not list a method that was never confirmed as armed, nor offer it as a method to add', async () => {
        const { bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/totp/setup').set('Authorization', bearer).send();

        const response = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.body.enabled).toBe(false);
        expect(response.body.methods).toEqual([]);
        expect((response.body.available as { method: string }[]).map((m) => m.method)).toEqual(
            expect.arrayContaining(['totp'])
        );
    });

    it('keeps an armed email armed: a replace is refused before any code is checked', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes } = await enrollEmail(bearer);

        const refused = await api()
            .post('/account/2fa/methods/email/setup')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });
        const response = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(refused.status).toBe(422);
        expect(response.body.enabled).toBe(true);
        expect((response.body.methods as { method: string }[]).map((m) => m.method)).toEqual([
            'email'
        ]);
        // Refused before the code was looked at: the backup code was not spent.
        expect(response.body.backupCodesRemaining).toBe(10);
    });

    it('keeps the device factor armed while a replace waits for its confirm', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });

        const response = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.body.enabled).toBe(true);
        expect((response.body.methods as { method: string }[]).map((m) => m.method)).toEqual([
            'totp'
        ]);
    });
});

/** Every mail queued with this template, oldest first. */
const mailsOf = (template: string) => mockOutbox.filter((mail) => mail.template === template);

describe('changing factors once one is armed', () => {
    it('needs no code for the FIRST factor: a fresh password is all there is to prove', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(200);
    });

    it('refuses a second method without a code, and leaves the armed one armed', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/methods/email/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(422);
        expect(mailsOf('account.two-factor-code')).toEqual([]);
    });

    it('refuses a replace without a code, and the factor being replaced stays armed', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send();
        const status = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.status).toBe(422);
        expect(status.body.enabled).toBe(true);
        expect((status.body.methods as { method: string }[]).map((m) => m.method)).toEqual([
            'totp'
        ]);
    });

    it('refuses a wrong code the same way, and disarms nothing', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: '000000' });
        const status = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.status).toBe(422);
        expect(status.body.enabled).toBe(true);
    });

    it('accepts an unused backup code, which is the lost-phone route, and spends it', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });
        const status = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(response.status).toBe(200);
        expect(status.body.backupCodesRemaining).toBe(9);
    });

    it('lets an email-only account regenerate its backup codes with a code sent to it first', async () => {
        const { bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        mockOutbox.length = 0;

        const sent = await api()
            .post('/account/2fa/methods/email/send')
            .set('Authorization', bearer)
            .send();
        const response = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: mailedCode() });

        expect(sent.status).toBe(200);
        expect(response.status).toBe(200);
        expect(response.body.backupCodes).toHaveLength(10);
        // One mail to prove, nothing carrying a new code: an armed email is not replaced.
        expect(mailsOf('account.two-factor-code')).toHaveLength(1);
    });
});

describe('sending a code to a signed-in account', () => {
    it('answers 404 for a method this deployment does not run', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/methods/carrier-pigeon/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(404);
    });

    it('refuses a method the account has not armed, and mails nothing', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/methods/email/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(422);
        expect(mailsOf('account.two-factor-code')).toEqual([]);
    });

    it('refuses a method that does not deliver', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/methods/totp/send')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(422);
    });

    it('mails a code to the account, masked in the answer, and a code that then proves the caller', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes } = await enrollEmail(bearer);
        mockOutbox.length = 0;

        const response = await api()
            .post('/account/2fa/methods/email/send')
            .set('Authorization', bearer)
            .send();
        const regenerate = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: mailedCode() });

        expect(response.status).toBe(200);
        expect(response.body.sentTo).toBe('a***a@example.com');
        expect(mailsOf('account.two-factor-code')).toHaveLength(1);
        expect(regenerate.status).toBe(200);
        expect(regenerate.body.backupCodes).not.toEqual(backupCodes);
    });

    it('refuses a second send inside the cooldown, and mails once', async () => {
        const { bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        mockOutbox.length = 0;
        await api().post('/account/2fa/methods/email/send').set('Authorization', bearer).send();

        const second = await api()
            .post('/account/2fa/methods/email/send')
            .set('Authorization', bearer)
            .send();

        expect(second.status).toBe(429);
        expect(second.body.errors[0].details.retryAfter).toBeGreaterThan(0);
        expect(mailsOf('account.two-factor-code')).toHaveLength(1);
    });
});

describe('telling the account holder their factors changed', () => {
    it('mails once when a factor is armed', async () => {
        const { bearer } = await authenticateVerified();

        await enrollTotp(bearer);

        expect(mailsOf('account.two-factor-changed')).toHaveLength(1);
        expect(mailsOf('account.two-factor-changed')[0]?.data.body).toContain('totp');
    });

    it('mails a removal, naming the factor, when another stays armed', async () => {
        const { bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        await enrollEmail(bearer, backupCodes[0]);
        mockOutbox.length = 0;

        await api()
            .post('/account/2fa/methods/email/remove')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);

        const [mail] = mailsOf('account.two-factor-changed');
        expect(mail?.data.body).toContain('removed');
        expect(mail?.data.body).toContain('email');
    });

    it('mails that 2FA is off when the last factor is removed', async () => {
        const { bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        mockOutbox.length = 0;

        await api()
            .post('/account/2fa/methods/totp/remove')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);

        expect(mailsOf('account.two-factor-changed')).toHaveLength(1);
        expect(mailsOf('account.two-factor-changed')[0]?.data.body).toContain('turned off');
    });

    it('mails that 2FA is off when every factor is disabled at once', async () => {
        const { bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        mockOutbox.length = 0;

        await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);

        expect(mailsOf('account.two-factor-changed')[0]?.data.body).toContain('turned off');
    });

    it('mails that the backup codes were replaced', async () => {
        const { bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        mockOutbox.length = 0;

        await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);

        const [mail, ...rest] = mailsOf('account.two-factor-changed');
        expect(rest).toEqual([]);
        expect(mail?.data.body).toContain('backup codes');
    });

    it('mails nothing for a refused change', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        mockOutbox.length = 0;

        await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: '000000' });
        await forgetSessionEpoch(bearer);

        expect(mailsOf('account.two-factor-changed')).toEqual([]);
    });
});

describe('enrolling the device factor', () => {
    it('answers 404 for a method this deployment does not run', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/methods/carrier-pigeon/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(404);
    });

    it('returns a fresh secret and its otpauth:// URI, and sends no mail', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(200);
        expect(response.body.delivers).toBe(false);
        expect(response.body.secret).toEqual(expect.any(String));
        expect(response.body.otpauthUri).toMatch(/^otpauth:\/\/totp\//);
        expect(mockOutbox).toEqual([]);
    });

    it('refuses to confirm on a wrong code', async () => {
        const { bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/totp/setup').set('Authorization', bearer).send();

        const response = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: '000000' });
        await forgetSessionEpoch(bearer);

        expect(response.status).toBe(422);
    });

    it('arms the account and returns backup codes on the right code', async () => {
        const { bearer } = await authenticateVerified();

        const { backupCodes } = await enrollTotp(bearer);

        expect(backupCodes.length).toBe(10);
        expect(new Set(backupCodes).size).toBe(backupCodes.length);

        const profile = await api().get('/account').set('Authorization', bearer).send();
        expect(profile.body.twoFactorEnabledAt).toEqual(expect.any(String));
    });

    it('a pending, unconfirmed factor does not change login', async () => {
        const { user, bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/totp/setup').set('Authorization', bearer).send();

        const login = await startLogin(user.email);

        expect(login.status).toBe(200);
        expect(login.body.token).toEqual(expect.any(String));
        expect(login.body.mfaRequired).toBeUndefined();
    });
});

describe('enrolling the email factor', () => {
    it('refuses an account whose address is not verified', async () => {
        const { bearer } = await authenticateUnverified();

        const response = await api()
            .post('/account/2fa/methods/email/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(422);
        expect(mockOutbox).toEqual([]);
    });

    it('mails a code and answers with the MASKED address, never the whole one', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/methods/email/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(200);
        expect(response.body.delivers).toBe(true);
        expect(response.body.sentTo).toBe('a***a@example.com');
        expect(response.body.sentTo).not.toContain('ada@example.com');
        expect(response.body.secret).toBeUndefined();
        expect(mockOutbox).toHaveLength(1);
        expect(mailedCode()).toMatch(/^\d{6}$/);
    });

    it('arms the account on the mailed code', async () => {
        const { bearer } = await authenticateVerified();

        await enrollEmail(bearer);

        const status = await api().get('/account/2fa').set('Authorization', bearer).send();
        expect((status.body.methods as { method: string }[]).map((m) => m.method)).toEqual([
            'email'
        ]);
    });

    it('refuses a code that was never mailed', async () => {
        const { bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/email/setup').set('Authorization', bearer).send();

        const response = await api()
            .post('/account/2fa/methods/email/confirm')
            .set('Authorization', bearer)
            .send({ code: '000000' });
        await forgetSessionEpoch(bearer);

        expect(response.status).toBe(422);
    });

    it('refuses a second send inside the cooldown, and says how long to wait', async () => {
        const { bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/email/setup').set('Authorization', bearer).send();

        const response = await api()
            .post('/account/2fa/methods/email/setup')
            .set('Authorization', bearer)
            .send();

        expect(response.status).toBe(429);
        expect(response.body.errors[0].details.retryAfter).toBeGreaterThan(0);
        // The cooldown is what stops the mail, not just the response: one queued message, not two.
        expect(mockOutbox).toHaveLength(1);
    });

    it('mints no second set of backup codes for a second factor', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes: first } = await enrollTotp(bearer);
        const { backupCodes: second } = await enrollEmail(bearer, first[0]);

        expect(first).toHaveLength(10);
        /**
         * They recover the ACCOUNT, not the method — a second factor re-issuing them would
         * silently invalidate the list the user already wrote down.
         */
        expect(second).toEqual([]);
    });
});

describe('logging in with a device factor', () => {
    it('answers a challenge instead of a token, naming what it accepts', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const login = await startLogin(user.email);

        expect(login.status).toBe(200);
        expect(login.body.mfaRequired).toBe(true);
        expect(login.body.challenge).toEqual(expect.any(String));
        expect(login.body.defaultMethod).toBe('totp');
        expect(login.body.methods).toEqual([{ method: 'totp', delivers: false }]);
        expect(login.headers['set-cookie']).toBeUndefined();
    });

    it('rejects a wrong code against the challenge', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        const login = await startLogin(user.email);

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: '000000' });

        expect(response.status).toBe(422);
    });

    it('refuses an empty code at the schema, without taking a wrong-code attempt', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        const login = await startLogin(user.email);

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: '' });

        expect(response.status).toBe(422);
        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
    });

    it('mints a session on the right code, carrying otp in amr', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const login = await startLogin(user.email);

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: await codeFor(secret, 1) });

        expect(response.status).toBe(200);
        const claims = decodeJwt(response.body.token as string) as { amr?: string[] };
        expect(claims.amr).toEqual(['pwd', 'otp']);
    });

    it('carries the ticked "remember me" tier through the 2FA step into a persistent cookie', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD, remember: 'medium' });

        const response = await api()
            .post('/account/login/2fa')
            .send({
                challenge: login.body.challenge,
                code: await codeFor(secret, 1),
                remember: 'medium'
            });

        expect(response.status).toBe(200);
        const maxAge = /max-age=(\d+)/i.exec(setCookie(response, '__Host-session') ?? '')?.[1];
        expect(Number(maxAge)).toBe(getExpiryTime(RememberTier.medium));
    });

    it('answers the 2FA step with a browser-session cookie when no tier was ticked', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const login = await startLogin(user.email);

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: await codeFor(secret, 1) });

        expect(response.status).toBe(200);
        expect(setCookie(response, '__Host-session')).toBeDefined();
        expect(setCookie(response, '__Host-session')).not.toMatch(/max-age=|expires=/i);
        expect(setCookie(response, '__Host-isAuth')).not.toMatch(/max-age=|expires=/i);
    });

    it('refuses a tier the contract does not declare on the 2FA step', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const login = await startLogin(user.email);

        const response = await api()
            .post('/account/login/2fa')
            .send({
                challenge: login.body.challenge,
                code: await codeFor(secret, 1),
                remember: 'forever'
            });

        expect(response.status).toBe(422);
    });

    it('refuses the identical code on a second, separate login — replay protection', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const code = await codeFor(secret, 1);

        const firstLogin = await startLogin(user.email);
        const first = await api()
            .post('/account/login/2fa')
            .send({ challenge: firstLogin.body.challenge, code });
        expect(first.status).toBe(200);

        const secondLogin = await startLogin(user.email);
        const second = await api()
            .post('/account/login/2fa')
            .send({ challenge: secondLogin.body.challenge, code });

        expect(second.status).toBe(422);
    });

    it('accepts a backup code once, and refuses it a second time', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const [backupCode] = backupCodes;

        const firstLogin = await startLogin(user.email);
        const first = await api()
            .post('/account/login/2fa')
            .send({ challenge: firstLogin.body.challenge, code: backupCode });
        expect(first.status).toBe(200);

        const secondLogin = await startLogin(user.email);
        const second = await api()
            .post('/account/login/2fa')
            .send({ challenge: secondLogin.body.challenge, code: backupCode });

        expect(second.status).toBe(422);
    });

    it('kills the challenge after too many wrong attempts, regardless of the account/address budgets', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        const login = await startLogin(user.email);
        const { challenge } = login.body as { challenge: string };

        const attempts = await Promise.all(
            Array.from({ length: 6 }, () =>
                api().post('/account/login/2fa').send({ challenge, code: '000000' })
            )
        );

        expect(attempts.some((response) => response.status === 429)).toBe(true);
    });

    it('spends the challenge on success — presenting it again fails even with a fresh code', async () => {
        /**
         * The property the JWT design never had: a challenge is a single-use, revocable token now
         * (a row in the account's token store), not a self-verifying signature good for its whole TTL.
         */
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const login = await startLogin(user.email);
        const { challenge } = login.body as { challenge: string };

        const first = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: await codeFor(secret, 1) });
        expect(first.status).toBe(200);

        /**
         * A different, otherwise-valid code — this fails on the CHALLENGE being gone, not on
         * TOTP's own replay guard, which the earlier "replay protection" test already covers.
         */
        const second = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: await codeFor(secret, 1) });
        expect(second.status).toBe(401);
    });

    it('leaves the challenge live after a wrong code, for a right one to still use', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const login = await startLogin(user.email);
        const { challenge } = login.body as { challenge: string };

        const wrong = await api().post('/account/login/2fa').send({ challenge, code: '000000' });
        expect(wrong.status).toBe(422);

        const right = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: await codeFor(secret, 1) });
        expect(right.status).toBe(200);
    });

    it('refuses a challenge past its expiry, the same as a forged one', async () => {
        /**
         * Planted already expired, like the stale-reset-token case in `self-service.test.ts`'s
         * `findLiveToken` suite: `issueToken` cannot produce a past `expiresAt` itself, and this is
         * the state a genuinely stale challenge reaches while the database's TTL monitor has yet
         * to delete it. A purely signed challenge, with no server-side record, would verify for its
         * whole TTL; this one is refused the moment it is past its stored deadline.
         */
        const user = await createUser({ email: 'stale-challenge@example.com' });
        await plantToken(user.id, 'mfa-challenge', 'stale-mfa-challenge', { ttlMs: -1000 });

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: 'stale-mfa-challenge', code: '000000' });

        expect(response.status).toBe(401);
    });
});

describe('logging in with the email factor', () => {
    it('offers the method, masked, and a longer challenge than a device-only account gets', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);

        const login = await startLogin(user.email);

        /**
         * No `enrolledAt`: whoever is answering this challenge has proved a password and nothing
         * else, and when the factor was armed is not theirs to know.
         */
        expect(login.body.methods).toEqual([
            { method: 'email', delivers: true, target: 'a***a@example.com', resendAfter: 30 }
        ]);
        // Ten minutes, not five: the code has an SMTP queue and a person switching apps to survive.
        const remaining = new Date(login.body.expiresAt as string).getTime() - Date.now();
        expect(remaining).toBeGreaterThan(300_000);
    });

    it('sends nothing until asked — the password step must not mail anyone', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        mockOutbox.length = 0;

        await startLogin(user.email);

        // Otherwise every password guess against a known address is a free message to its owner.
        expect(mockOutbox).toEqual([]);
    });

    it('mails a code on request and completes the login with it', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        const login = await startLogin(user.email);
        const { challenge } = login.body as { challenge: string };
        mockOutbox.length = 0;

        const send = await api()
            .post('/account/login/2fa/send')
            .send({ challenge, method: 'email' });
        expect(send.status).toBe(200);
        expect(send.body.sentTo).toBe('a***a@example.com');

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: mailedCode() });

        expect(response.status).toBe(200);
        const claims = decodeJwt(response.body.token as string) as { amr?: string[] };
        expect(claims.amr).toEqual(['pwd', 'otp']);
    });

    it('refuses a resend inside the cooldown', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        const login = await startLogin(user.email);
        const { challenge } = login.body as { challenge: string };

        await api().post('/account/login/2fa/send').send({ challenge, method: 'email' });
        const second = await api()
            .post('/account/login/2fa/send')
            .send({ challenge, method: 'email' });

        expect(second.status).toBe(429);
    });

    it('refuses to send through a method the account has not armed', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        const login = await startLogin(user.email);

        const response = await api()
            .post('/account/login/2fa/send')
            .send({ challenge: login.body.challenge, method: 'email' });

        expect(response.status).toBe(422);
        expect(mockOutbox.filter(({ template }) => template === 'account.two-factor-code')).toEqual(
            []
        );
    });

    it('refuses to send against a forged challenge', async () => {
        const response = await api()
            .post('/account/login/2fa/send')
            .send({ challenge: 'not-a-real-challenge', method: 'email' });

        expect(response.status).toBe(401);
        expect(mockOutbox).toEqual([]);
    });

    it('burns the code after DELIVERED_CODE_MAX_ATTEMPTS wrong guesses, ACROSS challenges', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        mockOutbox.length = 0;
        const userId = user._id.toString();
        await twoFactorService.sendLoginCode(
            await mintChallenge(userId),
            'email',
            testCallerContext
        );
        const code = mailedCode();

        /**
         * Driven at the SERVICE, not over HTTP, and a fresh challenge per guess — both deliberate.
         *
         * A fresh challenge because that is the attack: `mfaChallengeLimiter` caps attempts against
         * one challenge, but the delivered code lives on the user document and outlives any single
         * challenge, so a caller who simply logs in again would otherwise get a clean budget to
         * keep guessing the SAME six digits with. The per-code ceiling is what closes that, and
         * nothing else does.
         *
         * At the service because the route's own credential budget — shared with every other suite
         * in this run — refuses the sixth call before the ceiling can answer, which would leave
         * this asserting on a limiter rather than on the ceiling.
         *
         * Sequential, not concurrent: the ceiling is a counter on one document, and parallel calls
         * would race each other's read-modify-write instead of testing it.
         */
        for (let attempt = 0; attempt < DELIVERED_CODE_MAX_ATTEMPTS; attempt++)
            await twoFactorService.verifyLoginChallenge(
                await mintChallenge(userId),
                '000000',
                testCallerContext
            );

        const result = await twoFactorService.verifyLoginChallenge(
            await mintChallenge(userId),
            code,
            testCallerContext
        );

        expect(result.success).toBe(false);
    });

    it('burns an ENROLLMENT code after the same ceiling', async () => {
        const { bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/email/setup').set('Authorization', bearer).send();
        const code = mailedCode();

        /**
         * Over HTTP because the confirm route carries no limiter of its own — the ceiling is the
         * only thing bounding guesses here, which is exactly what this asserts.
         */
        for (let attempt = 0; attempt < DELIVERED_CODE_MAX_ATTEMPTS; attempt++)
            await api()
                .post('/account/2fa/methods/email/confirm')
                .set('Authorization', bearer)
                .send({ code: '000000' });
        await forgetSessionEpoch(bearer);

        const response = await api()
            .post('/account/2fa/methods/email/confirm')
            .set('Authorization', bearer)
            .send({ code });
        await forgetSessionEpoch(bearer);

        expect(response.status).toBe(422);
    });
});

describe('several factors at once', () => {
    it('offers both, device first, and accepts either', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        await enrollEmail(bearer, backupCodes[0]);

        const login = await startLogin(user.email);
        expect((login.body.methods as { method: string }[]).map((m) => m.method)).toEqual([
            'totp',
            'email'
        ]);
        // The cheapest for the user: no round-trip, no mailbox.
        expect(login.body.defaultMethod).toBe('totp');

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: await codeFor(secret, 1) });

        expect(response.status).toBe(200);
    });

    it('removing one leaves the other armed, and login still challenges', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        await enrollEmail(bearer, backupCodes[0]);

        const removal = await api()
            .post('/account/2fa/methods/email/remove')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);
        expect(removal.status).toBe(200);

        const login = await startLogin(user.email);
        expect(login.body.mfaRequired).toBe(true);
        expect((login.body.methods as { method: string }[]).map((m) => m.method)).toEqual(['totp']);
    });

    it('removing the LAST one turns the feature off, backup codes included', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);

        await api()
            .post('/account/2fa/methods/totp/remove')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);

        const status = await api().get('/account/2fa').set('Authorization', bearer).send();
        expect(status.body.enabled).toBe(false);
        /**
         * Left behind, they would arm the NEXT enrollment with a list the user wrote down for a
         * factor that no longer exists.
         */
        expect(status.body.backupCodesRemaining).toBe(0);

        const login = await startLogin(user.email);
        expect(login.body.token).toEqual(expect.any(String));
    });

    it('accepts a code from the OTHER armed factor when removing one', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        await enrollEmail(bearer, backupCodes[0]);
        mockOutbox.length = 0;

        /**
         * Proving the email factor to remove the authenticator: any armed factor proves the
         * account, which is what the removal is really guarding.
         */
        const login = await api()
            .post('/account/login')
            .send({ email: 'ada@example.com', password: PLAIN_PASSWORD });
        const send = await api()
            .post('/account/login/2fa/send')
            .send({ challenge: login.body.challenge, method: 'email' });
        expect(send.status).toBe(200);

        const removal = await api()
            .post('/account/2fa/methods/totp/remove')
            .set('Authorization', bearer)
            .send({ code: mailedCode() });
        await forgetSessionEpoch(bearer);

        expect(removal.status).toBe(200);
    });
});

describe('disabling 2FA', () => {
    it('refuses on a wrong code', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: '000000' });
        await forgetSessionEpoch(bearer);

        expect(response.status).toBe(422);
    });

    it('turns 2FA off on the right code, and login stops challenging', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        await enrollEmail(bearer, backupCodes[0]);

        const disable = await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        await forgetSessionEpoch(bearer);
        expect(disable.status).toBe(200);

        const login = await startLogin(user.email);

        expect(login.body.token).toEqual(expect.any(String));
        expect(login.body.mfaRequired).toBeUndefined();
    });
});

describe('regenerating backup codes', () => {
    it('refuses on a wrong code', async () => {
        const { bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const response = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: '000000' });

        expect(response.status).toBe(422);
    });

    it('refuses when 2FA is not enabled', async () => {
        const { bearer } = await authenticateVerified();

        const response = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: '000000' });

        expect(response.status).toBe(422);
    });

    it('mints a fresh set on the right code, and the old set stops working', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes: oldCodes } = await enrollTotp(bearer);

        const regenerate = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });

        expect(regenerate.status).toBe(200);
        const freshCodes = regenerate.body.backupCodes as string[];
        expect(freshCodes.length).toBe(10);
        expect(new Set(freshCodes).size).toBe(10);
        // A fresh draw, not the same list handed back again.
        expect(freshCodes.some((code) => oldCodes.includes(code))).toBe(false);

        const status = await api().get('/account/2fa').set('Authorization', bearer).send();
        expect(status.body.backupCodesRemaining).toBe(10);

        const login = await startLogin(user.email);
        const stale = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: oldCodes[0] });
        expect(stale.status).toBe(422);
    });

    it('accepts an unused backup code to prove the caller, same as disabling would', async () => {
        const { bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);

        const regenerate = await api()
            .post('/account/2fa/backup-codes')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });

        expect(regenerate.status).toBe(200);
    });
});

describe('no staff path strips a second factor', () => {
    /**
     * A credential is its owner's alone: the route that once cleared a second factor for an
     * admin is gone, the factor stays armed, and a lost one is a technician's hand edit.
     */
    it('answers 404 to an admin, leaves the factor armed, and login still challenges', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        const { bearer: adminBearer } = await authenticateAs('admin');

        const attempt = await api()
            .delete(`/users/${user._id.toString()}/2fa`)
            .set('Authorization', adminBearer)
            .send();
        const login = await startLogin(user.email);

        expect(attempt.status).toBe(404);
        expect(login.body.mfaRequired).toBe(true);
    });
});

describe('the bypass — a challenge token must never authenticate a request on its own', () => {
    it('is rejected by isAuth, the same as any other invalid token', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        const login = await startLogin(user.email);
        const { challenge } = login.body as { challenge: string };

        const response = await api()
            .get('/account')
            .set('Authorization', `Bearer ${challenge}`)
            .send();

        expect(response.status).toBe(401);
    });
});

/** Types one wrong code into a call that checks an ARMED factor (replacing the TOTP factor). */
const wrongCode = (bearer: string) =>
    api()
        .post('/account/2fa/methods/totp/setup')
        .set('Authorization', bearer)
        .send({ code: '000000' });

/** The account's stored counter and lock, read straight from the database. */
const lockStateOf = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((stored) => ({
        failures: stored?.mfaFailures ?? 0,
        lockedUntil: stored?.mfaLockedUntil
    }));

describe('the per-account wrong-code lock', () => {
    it('answers the tenth wrong code with the lock, refuses the 11th even when it is right, and mails the owner once', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        mockOutbox.length = 0;

        for (let attempt = 0; attempt < 9; attempt++) {
            const response = await wrongCode(bearer);
            expect(response.status).toBe(422);
        }
        // The window's last reservation is the one that locks: its miss answers the lock, not a 422.
        const tenth = await wrongCode(bearer);
        expect(tenth.status).toBe(429);
        expect(tenth.body.errors[0].message).toContain('15 minutes');

        const refused = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });

        expect(refused.status).toBe(429);
        // The lock is a wrong-code budget: it answers with the rate limiter's own code.
        expect(refused.body.errors[0].code).toBe('RATE_LIMITED');
        // The wait is the lock's time left: the header and the body say the same number.
        const wait = Number(refused.headers['retry-after']);
        expect(Number.isInteger(wait)).toBe(true);
        expect(wait).toBeGreaterThanOrEqual(1);
        expect(wait).toBeLessThanOrEqual(900);
        expect(refused.body.errors[0].details).toEqual({ retryAfter: wait });
        expect(await lockStateOf(user.id)).toEqual({
            failures: 10,
            lockedUntil: expect.any(Date)
        });
        expect(mailsOf('account.two-factor-locked')).toHaveLength(1);
        // The armed factor survived: a refused check disarms nothing.
        const status = await api().get('/account/2fa').set('Authorization', bearer).send();
        expect(status.body.enabled).toBe(true);
    });

    it('lets a right code through once the lock has expired, and clears the counter', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { mfaFailures: 10, mfaLockedUntil: new Date(Date.now() - 1000) } }
        );

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });

        expect(response.status).toBe(200);
        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
    });

    it('hands a right code its reservation back, so mistypes never pile up across sessions', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        for (let attempt = 0; attempt < 4; attempt++) await wrongCode(bearer);

        await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });

        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
    });

    it('cannot be outrun by parallel wrong codes: exactly 10 are compared', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const responses = await Promise.all(Array.from({ length: 25 }, () => wrongCode(bearer)));

        const statuses = responses.map((response) => response.status);
        expect(statuses.filter((status) => status === 422)).toHaveLength(9);
        expect(statuses.filter((status) => status === 429)).toHaveLength(16);
        expect(await lockStateOf(user.id)).toMatchObject({ failures: 10 });
    });

    it('does not count a wrong code at enrolment confirm, where no factor is armed yet', async () => {
        const { user, bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/totp/setup').set('Authorization', bearer).send();

        for (let attempt = 0; attempt < 12; attempt++) {
            const response = await api()
                .post('/account/2fa/methods/totp/confirm')
                .set('Authorization', bearer)
                .send({ code: '000000' });
            await forgetSessionEpoch(bearer);
            expect(response.status).toBe(422);
        }

        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
    });

    it('counts wrong codes typed at the login challenge too, and refuses a locked login', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { mfaFailures: 10, mfaLockedUntil: new Date(Date.now() + 60_000) } }
        );
        const challenge = await mintChallenge(user.id);

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge, code: await codeFor(secret, 1) });

        expect(response.status).toBe(429);
        expect(response.headers['set-cookie']).toBeUndefined();
        // The lock was planted 60 s ahead, so the wait is what is left of it, not the full length.
        const wait = Number(response.headers['retry-after']);
        expect(wait).toBeGreaterThanOrEqual(58);
        expect(wait).toBeLessThanOrEqual(60);
        expect(response.body.errors[0].details.retryAfter).toBe(wait);
    });

    it('is cleared by a completed password reset', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { mfaFailures: 10, mfaLockedUntil: new Date(Date.now() + 60_000) } }
        );
        await plantToken(user.id, 'password', 'reset-clears-the-lock', { ttlMs: 60 * 60 * 1000 });

        const response = await api().post('/account/password/reset/confirm').send({
            token: 'reset-clears-the-lock',
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        });

        expect(response.status).toBe(204);
        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
    });

    it('lets exactly one of two concurrent right codes mint a session', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const challenge = await mintChallenge(user.id);
        const code = await codeFor(secret, 1);

        const responses = await Promise.all(
            Array.from({ length: 2 }, () =>
                api().post('/account/login/2fa').send({ challenge, code })
            )
        );

        expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
        expect(responses.filter((response) => response.status >= 500)).toEqual([]);
    });
});

/** The account's running total of wrong codes, read straight from the database. */
const totalOf = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((stored) => stored?.mfaTotalFailures ?? 0);

/** One login, both steps, with the code typed as given. */
const loginWith = async (email: string, code: string) => {
    const login = await startLogin(email);
    return api().post('/account/login/2fa').send({ challenge: login.body.challenge, code });
};

/** Sets fields on one method entry of an account, straight in the database. */
const patchEntry = (userId: string, method: string, fields: Record<string, unknown>) =>
    userRepository.updateMany(
        { _id: userId, 'twoFactorMethods.method': method },
        {
            $set: Object.fromEntries(
                Object.entries(fields).map(([field, value]) => [
                    `twoFactorMethods.$.${field}`,
                    value
                ])
            )
        }
    );

/** The account as stored, credentials and the pending replace included. */
const storedOf = (userId: string) => userRepository.findByIdWithCredentials(userId);

/** The status a login with this code answers. */
const loginStatus = (email: string, code: string) =>
    loginWith(email, code).then((response) => response.status);

/** The pending authenticator secret an account holds, if a replace is waiting. */
const pendingOf = (userId: string) =>
    storedOf(userId).then((stored) => stored?.pendingAuthenticator);

/** When the account became armed, if it is. */
const enabledAtOf = (userId: string) =>
    storedOf(userId).then((stored) => stored?.twoFactorEnabledAt);

/** Starts a replace of the authenticator app, proven with a backup code; answers the new secret. */
const startReplace = async (bearer: string, backupCode: string) => {
    const response = await api()
        .post('/account/2fa/methods/totp/setup')
        .set('Authorization', bearer)
        .send({ code: backupCode });
    return { status: response.status, secret: (response.body as { secret: string }).secret };
};

describe('replacing the authenticator app', () => {
    it('keeps the old app signing in until the new one is confirmed', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);

        const next = await startReplace(bearer, backupCodes[0]);
        const signIn = await loginWith(user.email, await codeFor(secret, 1));

        expect(next.status).toBe(200);
        expect(next.secret).not.toBe(secret);
        expect(signIn.status).toBe(200);
    });

    it('refuses with the module’s own 422 when the app is removed while the replace starts', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const parkPending = userRepository.setPendingAuthenticator.bind(userRepository);
        // The removal lands between the code check and the write that parks the new secret.
        const parking = jest
            .spyOn(userRepository, 'setPendingAuthenticator')
            .mockImplementationOnce((id, pending) =>
                userRepository
                    .updateMany({ _id: id }, { $pull: { twoFactorMethods: { method: 'totp' } } })
                    .then(() => parkPending(id, pending))
            );

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: backupCodes[0] });

        // Parked once, by the replace: the refusal comes from that write finding no app, not from a pre-check.
        expect(parking).toHaveBeenCalledTimes(1);
        parking.mockRestore();
        expect(response.status).toBe(422);
        expect(response.body.errors[0].message).toContain("isn't enabled");
        expect(await pendingOf(user.id)).toBeUndefined();
    });

    it('swaps the new app in on its confirm: the new secret signs in, the old one no longer does', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        const next = await startReplace(bearer, backupCodes[0]);
        mockOutbox.length = 0;

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor(next.secret, 0) });

        expect(confirm.status).toBe(200);
        // A thief swapping the app must not do it silently: the owner is mailed.
        expect(mailsOf('account.two-factor-changed')[0]?.data.body).toContain('added or replaced');
        // The account still held codes (nine, one was spent): none are minted again.
        expect(confirm.body.backupCodes).toBeUndefined();
        // The swap ended every other session: the epoch moved.
        const stored = await storedOf(user.id);
        expect(stored?.pendingAuthenticator).toBeUndefined();
        expect(stored?.tokensValidAfter).toEqual(expect.any(Date));
        await forgetSessionEpoch(bearer);
        expect(await loginStatus(user.email, await codeFor(secret, 1))).toBe(422);
        expect(await loginStatus(user.email, await codeFor(next.secret, 1))).toBe(200);
    });

    it('refuses a wrong code at the confirm and leaves the old app armed', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        await startReplace(bearer, backupCodes[0]);

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: '000000' });

        expect(confirm.status).toBe(422);
        expect(await loginStatus(user.email, await codeFor(secret, 1))).toBe(200);
    });

    it('confirms a new secret that is just under ten minutes old', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const next = await startReplace(bearer, backupCodes[0]);
        await userRepository.updateMany(
            { _id: user.id },
            {
                $set: {
                    'pendingAuthenticator.startedAt': new Date(Date.now() - 9 * 60_000 - 50_000)
                }
            }
        );

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor(next.secret, 0) });

        expect(confirm.status).toBe(200);
    });

    it('answers "start again" and arms nothing when the app is removed between the check and the swap', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const next = await startReplace(bearer, backupCodes[0]);
        const swap = userRepository.swapAuthenticator.bind(userRepository);
        // The removal lands after the confirm read the account, before its swap is written.
        jest.spyOn(userRepository, 'swapAuthenticator').mockImplementationOnce((...args) =>
            userRepository
                .updateMany({ _id: user.id }, { $pull: { twoFactorMethods: { method: 'totp' } } })
                .then(() => swap(...args))
        );

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor(next.secret, 0) });

        expect(confirm.status).toBe(422);
        const stored = await storedOf(user.id);
        expect(stored?.twoFactorMethods.some((entry) => entry.method === 'totp')).toBe(false);
    });

    it('refuses a confirm once the new secret is ten minutes old', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const next = await startReplace(bearer, backupCodes[0]);
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { 'pendingAuthenticator.startedAt': new Date(Date.now() - 11 * 60_000) } }
        );

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor(next.secret, 0) });

        expect(confirm.status).toBe(422);
    });

    it('refuses a confirm when the account ended its sessions after the replace started', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const next = await startReplace(bearer, backupCodes[0]);
        await userRepository.updateMany(
            { _id: user.id },
            {
                $set: {
                    'pendingAuthenticator.startedAt': new Date(Date.now() - 5 * 60_000),
                    tokensValidAfter: new Date(Date.now() - 60_000)
                }
            }
        );

        // A session of the account as it stands: the secret parked before the epoch is the only thing left to refuse.
        const current = await mintSession(user.id, { amr: ['pwd', 'otp'] });

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', current.bearer)
            .send({ code: await codeFor(next.secret, 0) });

        expect(confirm.status).toBe(422);
    });

    it('drops the waiting secret when the app is removed', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        await enrollEmail(bearer, backupCodes[0]);
        await startReplace(bearer, backupCodes[1]);

        const removal = await api()
            .post('/account/2fa/methods/totp/remove')
            .set('Authorization', bearer)
            .send({ code: backupCodes[2] });

        expect(removal.status).toBe(200);
        expect(await pendingOf(user.id)).toBeUndefined();
    });

    it('drops the waiting secret when 2FA is turned off', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        await startReplace(bearer, backupCodes[0]);

        const disabled = await api()
            .post('/account/2fa/disable')
            .set('Authorization', bearer)
            .send({ code: backupCodes[1] });

        expect(disabled.status).toBe(200);
        expect(await pendingOf(user.id)).toBeUndefined();
    });
});

/** An account with the app and the email factor armed, then the app's stored secret ruined. */
const withRuinedApp = async () => {
    const { user, bearer } = await authenticateVerified();
    const { backupCodes } = await enrollTotp(bearer);
    await enrollEmail(bearer, backupCodes[0]);
    await patchEntry(user.id, 'totp', { secret: 'v1:not-a-secret-anyone-can-open' });
    return { user, bearer, backupCodes };
};

/** The challenge's email code: send it, read it from the outbox. */
const emailChallengeCode = async (email: string) => {
    const login = await startLogin(email);
    await api()
        .post('/account/login/2fa/send')
        .send({ challenge: login.body.challenge, method: 'email' });
    return { challenge: login.body.challenge as string, code: mailedCode() };
};

/** How many unreadable app secrets the process has counted so far. */
const unreadableCount = () =>
    authTwoFactorSecretUnreadableTotal.get().then(({ values }) => values[0]?.value ?? 0);

describe('an authenticator-app secret the server cannot read', () => {
    it('lets the email code and a backup code still sign in, counts it, and names the account in the log', async () => {
        const { user, backupCodes } = await withRuinedApp();
        const errors = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        const before = await unreadableCount();

        const byEmail = await emailChallengeCode(user.email);
        const emailed = await api().post('/account/login/2fa').send(byEmail);
        const backedUp = await loginWith(user.email, backupCodes[3]);

        expect(emailed.status).toBe(200);
        expect(backedUp.status).toBe(200);
        expect((await unreadableCount()) - before).toBe(2);
        // The error itself, never its text: only then can the logger clean what it quotes.
        expect(errors).toHaveBeenCalledWith(
            expect.objectContaining({ userId: user.id, error: expect.any(Error) as Error })
        );
        errors.mockRestore();
    });

    it('does not count a code that compared nothing in the running total, nor mail a lock for it', async () => {
        const { user } = await withRuinedApp();
        // Email armed too, but no code in flight: every typed code compares nothing.
        const errors = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        mockOutbox.length = 0;

        for (let attempt = 0; attempt < 9; attempt++)
            expect(await loginStatus(user.email, '123456')).toBe(422);
        const tenth = await loginWith(user.email, '123456');

        // The window locked (the reservation is the guard), but nothing was guessed against.
        expect(tenth.status).toBe(429);
        expect(await totalOf(user.id)).toBe(0);
        expect(mailsOf('account.two-factor-locked')).toEqual([]);
        errors.mockRestore();
    });

    it('still errors at the enrolment confirm of a fresh secret: the person is setting it up', async () => {
        const { user, bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/totp/setup').set('Authorization', bearer).send();
        await patchEntry(user.id, 'totp', { secret: 'v1:not-a-secret-anyone-can-open' });

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: '123456' });

        expect(confirm.status).toBeGreaterThanOrEqual(500);
    });
});

/** An account with the app armed and an email enrolment started, proven with a backup code. */
const withPendingEmail = async () => {
    const { user, bearer } = await authenticateVerified();
    const { backupCodes } = await enrollTotp(bearer);
    await api()
        .post('/account/2fa/methods/email/setup')
        .set('Authorization', bearer)
        .send({ code: backupCodes[0] });
    return { user, bearer };
};

/** The status of asking the signed-in account's email factor for a code. */
const sendStatus = (bearer: string) => send(bearer).then((response) => response.status);

/** Asks the signed-in account's email factor for a code. */
const send = (bearer: string) =>
    api().post('/account/2fa/methods/email/send').set('Authorization', bearer).send();

describe('resending the code of a pending email enrolment', () => {
    it('sends a new code through /send while the first is live, and the new code confirms', async () => {
        const { user, bearer } = await withPendingEmail();
        await patchEntry(user.id, 'email', { codeSentAt: new Date(Date.now() - 60_000) });
        mockOutbox.length = 0;

        const resent = await send(bearer);
        const confirm = await api()
            .post('/account/2fa/methods/email/confirm')
            .set('Authorization', bearer)
            .send({ code: mailedCode() });

        expect(resent.status).toBe(200);
        expect(mailsOf('account.two-factor-code')).toHaveLength(1);
        expect(confirm.status).toBe(200);
    });

    it('keeps the cooldown: a second send right away is refused', async () => {
        const { bearer } = await withPendingEmail();

        expect(await sendStatus(bearer)).toBe(429);
    });

    it('answers "start again" for a code that expired', async () => {
        const { user, bearer } = await withPendingEmail();
        await patchEntry(user.id, 'email', {
            codeSentAt: new Date(Date.now() - 3_600_000),
            codeExpiresAt: new Date(Date.now() - 1000)
        });
        mockOutbox.length = 0;

        const resent = await send(bearer);

        expect(resent.status).toBe(422);
        expect(resent.body.errors[0].message).toContain('Start again');
        expect(mailsOf('account.two-factor-code')).toEqual([]);
    });

    it('answers "start again" for a code whose attempts are spent', async () => {
        const { user, bearer } = await withPendingEmail();
        await patchEntry(user.id, 'email', {
            codeSentAt: new Date(Date.now() - 60_000),
            codeAttempts: DELIVERED_CODE_MAX_ATTEMPTS
        });

        expect(await sendStatus(bearer)).toBe(422);
    });
});

describe('the running total of wrong codes', () => {
    it('doubles the lock with every lock of the run, up to two hours', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        for (const [total, minutes] of [
            [19, 30],
            [29, 60],
            [49, 120]
        ] as const) {
            await userRepository.updateMany(
                { _id: user.id },
                {
                    $set: { mfaFailures: 9, mfaTotalFailures: total },
                    $unset: { mfaLockedUntil: '' }
                }
            );

            const locked = await wrongCode(bearer);
            const { lockedUntil } = await lockStateOf(user.id);

            expect(locked.status).toBe(429);
            expect(((lockedUntil?.getTime() ?? 0) - Date.now()) / 60_000).toBeCloseTo(minutes, 0);
        }
    });

    it('counts a wrong code that compared a readable app, and a right code clears the total', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);

        await wrongCode(bearer);
        await wrongCode(bearer);
        expect(await totalOf(user.id)).toBe(2);

        await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });
        expect(await totalOf(user.id)).toBe(0);
    });

    it('stops the app and emailed codes at 100: only a backup code works, and it starts the count over', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret, backupCodes } = await enrollTotp(bearer);
        await userRepository.updateMany({ _id: user.id }, { $set: { mfaTotalFailures: 100 } });

        const appCode = await loginWith(user.email, await codeFor(secret, 1));

        expect(appCode.status).toBe(422);
        expect(appCode.body.errors[0].message).toContain('backup code');
        expect(appCode.body.errors[0].code).toBe('TWO_FACTOR_FACTORS_OFF');
        // The factor is skipped, never removed: it is still armed.
        expect(await enabledAtOf(user.id)).toEqual(expect.any(Date));

        const backedUp = await loginWith(user.email, backupCodes[0]);
        expect(backedUp.status).toBe(200);
        expect(await totalOf(user.id)).toBe(0);
        expect(await loginStatus(user.email, await codeFor(secret, 1))).toBe(200);
    });

    it('stops emailed codes at 100 too', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        await userRepository.updateMany({ _id: user.id }, { $set: { mfaTotalFailures: 100 } });
        const login = await startLogin(user.email);
        await api()
            .post('/account/login/2fa/send')
            .send({ challenge: login.body.challenge, method: 'email' });

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: mailedCode() });

        expect(response.status).toBe(422);
        expect(response.body.errors[0].code).toBe('TWO_FACTOR_FACTORS_OFF');
    });

    it('is ended for the wait but not the count by a completed password reset', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);
        await userRepository.updateMany(
            { _id: user.id },
            {
                $set: {
                    mfaFailures: 10,
                    mfaTotalFailures: 100,
                    mfaLockedUntil: new Date(Date.now() + 60_000)
                }
            }
        );
        await plantToken(user.id, 'password', 'reset-keeps-the-total', { ttlMs: 60 * 60 * 1000 });

        const response = await api().post('/account/password/reset/confirm').send({
            token: 'reset-keeps-the-total',
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        });

        expect(response.status).toBe(204);
        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
        expect(await totalOf(user.id)).toBe(100);
    });
});

describe('the tenth code of a window', () => {
    it('still passes when it is right, and hands the reservation back', async () => {
        const { user, bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        await userRepository.updateMany({ _id: user.id }, { $set: { mfaFailures: 9 } });

        const response = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 1) });

        expect(response.status).toBe(200);
        expect(await lockStateOf(user.id)).toEqual({ failures: 0, lockedUntil: undefined });
    });

    it('saves the attempt a wrong emailed code spent, even though the miss answers the lock', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollEmail(bearer);
        const login = await startLogin(user.email);
        await api()
            .post('/account/login/2fa/send')
            .send({ challenge: login.body.challenge, method: 'email' });
        await userRepository.updateMany({ _id: user.id }, { $set: { mfaFailures: 9 } });

        const response = await api()
            .post('/account/login/2fa')
            .send({ challenge: login.body.challenge, code: '000000' });

        expect(response.status).toBe(429);
        const stored = await storedOf(user.id);
        const email = stored?.twoFactorMethods.find((entry) => entry.method === 'email');
        expect(email?.codeAttempts).toBe(1);
    });
});

describe('a typed code with spaces, dashes or capitals', () => {
    it('signs in at the login challenge with a backup code typed in capitals with a space', async () => {
        const { user, bearer } = await authenticateVerified();
        const { backupCodes } = await enrollTotp(bearer);
        const typed = `${backupCodes[0].slice(0, 5)} ${backupCodes[0].slice(5)}`.toUpperCase();

        expect(await loginStatus(user.email, typed)).toBe(200);
    });

    it('arms an emailed code typed with a space at the confirm', async () => {
        const { bearer } = await authenticateVerified();
        await api().post('/account/2fa/methods/email/setup').set('Authorization', bearer).send();
        const code = mailedCode();

        const confirm = await api()
            .post('/account/2fa/methods/email/confirm')
            .set('Authorization', bearer)
            .send({ code: `${code.slice(0, 3)} ${code.slice(3)}` });

        expect(confirm.status).toBe(200);
    });

    it('proves an app code typed with a dash at the re-check', async () => {
        const { bearer } = await authenticateVerified();
        const { secret } = await enrollTotp(bearer);
        const code = await codeFor(secret, 1);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', bearer)
            .send({
                method: 'password',
                password: PLAIN_PASSWORD,
                otp: `${code.slice(0, 3)}-${code.slice(3)}`
            });

        expect(response.status).toBe(200);
    });
});

describe('the status of an account whose factors are off', () => {
    it('says so only at the stop, and never as null', async () => {
        const { user, bearer } = await authenticateVerified();
        await enrollTotp(bearer);

        const before = await api().get('/account/2fa').set('Authorization', bearer).send();
        await userRepository.updateMany({ _id: user.id }, { $set: { mfaTotalFailures: 100 } });
        const after = await api().get('/account/2fa').set('Authorization', bearer).send();

        expect(before.body).not.toHaveProperty('factorsOff');
        expect(after.body.factorsOff).toBe(true);
        // The factors are skipped, not removed: the status still lists them.
        expect(after.body.enabled).toBe(true);
    });
});
