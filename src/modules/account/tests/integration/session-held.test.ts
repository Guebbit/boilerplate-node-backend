/**
 * @module
 * A session lives only while the account holds the epoch it was proved under, so a request that
 * the owner's "end every session" overtook cannot leave a session behind, whatever the timing and
 * whichever clock is read. Each case HOLDS one step of a thief's request with a gate, lets the
 * owner's action land, then releases it, in both session modes.
 *
 * @see docs/modules/account-sessions-cookie.md#the-session-epoch
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { cookieHeader } from '@tests/cookies';
import { gate, gated } from '@tests/gate';
import { logger } from '@infrastructure/adapters/logger';
import { SignJWT, generateKeyPair } from 'jose';
import { codeFor } from '@tests/totp';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import { accountUserService } from '@modules/users/friends/account';
import { armAuthenticator, TEST_AUTHENTICATOR_SECRET } from '@tests/authenticator';
import {
    endSessions,
    fireEndingRoute,
    FRONTEND_ORIGIN,
    plantToken,
    sessionRowsOf,
    signInAs,
    SESSION_MODES
} from '../factories';
import * as oauthService from '../../services/oauth';
import { sessionRepository } from '../../repository';
import { accountService } from '../../services';
import { activeStrategy } from '../../session/strategy';

setupTestDb();

/** The one allowed frontend origin of this file. */
const FRONTEND = FRONTEND_ORIGIN;

/** Whether a session cookie still opens a session: `GET /account` in `cookie` mode, a refresh in `jwt` mode. */
const cookieStatus = (cookie: string, mode: (typeof SESSION_MODES)[number]): Promise<number> =>
    (mode === 'cookie'
        ? api().get('/account').set('Cookie', cookie)
        : api().post('/account/refresh').set('Origin', FRONTEND).set('Cookie', cookie)
    ).then((response) => response.status);

/** A verified account that has signed in once, so the daily activity stamp cannot wait on a held write. */
const account = async (mode: (typeof SESSION_MODES)[number]) => {
    const user = await createUser({ verifiedAt: new Date() }, 'customer');
    const owner = await signInAs(user.email, mode);
    return { user, owner };
};

describe.each(SESSION_MODES)('a request held while the sessions end, in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({
            NODE_SESSION_MODE: mode,
            NODE_CORS_ORIGIN: FRONTEND,
            NODE_MAIL_TRANSPORT: 'outbox'
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    // After a logout everywhere nobody holds a session; after a password change only the owner's own re-minted one.
    it.each([
        ['logout-all', 0],
        ['password-change', 1]
    ] as const)(
        'refuses a step-up held after its check when a %s lands, and mints no session for it',
        async (cause, rowsLeft) => {
            const { user, owner } = await account(mode);
            const thief = await signInAs(user.email, mode);
            const hold = gated();
            const reauth = accountService.reauth.bind(accountService);
            jest.spyOn(accountService, 'reauth').mockImplementationOnce(hold.after(reauth));

            const stepUp = api()
                .post('/account/reauth')
                .set('Origin', FRONTEND)
                .set(thief.headers)
                .send({ method: 'password', password: PLAIN_PASSWORD })
                .then((response) => response);
            await hold.reached;
            const acted = await fireEndingRoute(cause, {
                id: user.id,
                email: user.email,
                headers: owner.headers
            });
            hold.release();
            const answered = await stepUp;

            expect(acted).toBeLessThan(300);
            expect(answered.status).toBe(401);
            // Nothing the step-up held survives: exactly the owner's own re-minted session, or none.
            expect(await sessionRowsOf(user.id)).toHaveLength(rowsLeft);
            expect(await cookieStatus(thief.cookie, mode)).toBe(401);
        }
    );

    it.each(['password-change', 'password-reset', 'logout-all', 'email-change-undo'] as const)(
        'kills a session made in the gap of a %s, between its stamp and its commit',
        async (cause) => {
            const { user, owner } = await account(mode);
            // The row sweep after the commit is held off: only the epoch may end the late login.
            jest.spyOn(sessionRepository, 'removeAll').mockResolvedValue(0);
            // The epoch is stored inside the transaction, and the change commits after: a login that
            // reads the old state in between proves itself under the old epoch.
            const hold = gated();
            const bump = userRepository.bumpSessionEpoch.bind(userRepository);
            jest.spyOn(userRepository, 'bumpSessionEpoch').mockImplementationOnce(hold.after(bump));
            const acting = fireEndingRoute(cause, {
                id: user.id,
                email: user.email,
                headers: owner.headers
            });
            await hold.reached;

            const late = await signInAs(user.email, mode);
            hold.release();
            const acted = await acting;

            expect(acted).toBeLessThan(300);
            expect(await cookieStatus(late.cookie, mode)).toBe(401);
        }
    );

    it('leaves the owner working after his own password change, and refuses what held an older epoch', async () => {
        const { user, owner } = await account(mode);

        const changed = await api()
            .post('/account/password')
            .set('Origin', FRONTEND)
            .set(owner.headers)
            .send({
                currentPassword: PLAIN_PASSWORD,
                password: REPLACEMENT_PASSWORD,
                passwordConfirm: REPLACEMENT_PASSWORD
            });

        expect(changed.status).toBe(200);
        expect(await cookieStatus(cookieHeader(changed, '__Host-session'), mode)).toBe(200);
        expect(await cookieStatus(owner.cookie, mode)).toBe(401);
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.tokensValidAfter).toBeInstanceOf(Date);
    });

    it('still ends the sessions after a clock set back an hour between two changes', async () => {
        const { user, owner } = await account(mode);
        await accountUserService.bumpSessionEpoch(user.id, new Date(Date.now() + 3_600_000));
        const second = await signInAs(user.email, mode);
        expect(await cookieStatus(second.cookie, mode)).toBe(200);

        // The next move comes from a clock an hour behind the first.
        const epoch = await accountUserService.bumpSessionEpoch(user.id, new Date());

        expect(epoch.getTime()).toBeGreaterThan(Date.now() + 3_599_000);
        expect(await cookieStatus(second.cookie, mode)).toBe(401);
        expect(await cookieStatus(owner.cookie, mode)).toBe(401);
    });

    it('refuses a sign-in challenge made before the sessions ended, at the second step', async () => {
        const { user } = await account(mode);
        await armAuthenticator(user.id);
        const first = await api()
            .post('/account/login')
            .set('Origin', FRONTEND)
            .send({ email: user.email, password: PLAIN_PASSWORD });
        expect(first.body.mfaRequired).toBe(true);
        // The sessions end while the person types the code.
        await endSessions('logout-all', user.id);

        const response = await api()
            .post('/account/login/2fa')
            .set('Origin', FRONTEND)
            .send({
                challenge: first.body.challenge as string,
                code: await codeFor(TEST_AUTHENTICATOR_SECRET, 0)
            });

        expect(response.status).toBe(401);
        expect(await sessionRowsOf(user.id)).toEqual([]);
    });

    it('refuses a deletion claim check made before the sessions ended, and restores nothing', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');
        const now = new Date();
        const found = await userRepository.findByIdWithCredentials(user.id);
        await accountUserService.scheduleOwnDeletion(
            now,
            new Date(now.getTime() + 30 * 86_400_000),
            () => Promise.resolve(found!)
        );
        await plantToken(user.id, 'deletion-restore', 'old-claim', {
            ttlMs: 3_600_000,
            amr: ['pwd'],
            epoch: 0
        });

        const response = await api()
            .post('/account/login/restore')
            .set('Origin', FRONTEND)
            .send({ challenge: 'old-claim' });

        // The claim check was made under epoch 0, and the deletion request moved it.
        expect(response.status).toBe(401);
        expect(await sessionRowsOf(user.id)).toEqual([]);
    });
});

/** The statuses of every credential an answer hands out, presented once each. */
const presented = (
    answered: Awaited<ReturnType<typeof signInAs>>['response'],
    mode: (typeof SESSION_MODES)[number]
): Promise<number[]> => {
    if (answered.status !== 200) return Promise.resolve([]);
    const cookie = cookieHeader(answered, '__Host-session');
    const bearer =
        mode === 'jwt'
            ? api()
                  .get('/account')
                  .set('Authorization', `Bearer ${answered.body.token as string}`)
                  .then((response) => response.status)
            : Promise.resolve(401);
    return Promise.all([bearer, cookieStatus(cookie, mode)]);
};

/** Hold the next row insert, run the reset to its end, then let the insert land. */
const heldWhileResetCompletes = async (
    user: { id: string; email: string },
    start: () => Promise<unknown>
) => {
    const hold = gate();
    const reached = gate();
    const insert = sessionRepository.insert.bind(sessionRepository);
    jest.spyOn(sessionRepository, 'insert').mockImplementationOnce((row) => {
        reached.open();
        return hold.promise.then(() => insert(row));
    });
    // A supertest request only starts once something awaits it.
    const pending = Promise.resolve(start());
    await reached.promise;
    const reset = await fireEndingRoute('password-reset', {
        id: user.id,
        email: user.email,
        headers: {}
    });
    hold.open();
    return { reset, answered: await pending };
};

describe.each(SESSION_MODES)(
    'a sign-in held at its row insert while a password reset completes, in %s mode',
    (mode) => {
        beforeEach(() => {
            setEnvironment({
                NODE_SESSION_MODE: mode,
                NODE_CORS_ORIGIN: FRONTEND,
                NODE_MAIL_TRANSPORT: 'outbox'
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('leaves a login that read the old password with nothing usable', async () => {
            const user = await createUser({ verifiedAt: new Date() }, 'customer');

            const { reset, answered } = await heldWhileResetCompletes(user, () =>
                api()
                    .post('/account/login')
                    .set('Origin', FRONTEND)
                    .send({ email: user.email, password: PLAIN_PASSWORD })
            );

            expect(reset).toBeLessThan(300);
            const response = answered as Awaited<ReturnType<typeof signInAs>>['response'];
            // In jwt mode the access token is made after the row and is refused there: nothing is handed out.
            const refused = mode === 'jwt';
            expect(response.status).toBe(refused ? 401 : 200);
            expect(await presented(response, mode)).toEqual(refused ? [] : [401, 401]);
        });

        if (mode === 'jwt') {
            it('leaves a refresh that was already running with nothing usable', async () => {
                const { user, owner } = await account(mode);

                const { reset, answered } = await heldWhileResetCompletes(user, () =>
                    api()
                        .post('/account/refresh')
                        .set('Origin', FRONTEND)
                        .set('Cookie', owner.cookie)
                );

                expect(reset).toBeLessThan(300);
                const response = answered as Awaited<ReturnType<typeof signInAs>>['response'];
                expect(response.status).toBe(200);
                expect(cookieHeader(response, '__Host-session')).not.toBe('');
                expect(await presented(response, mode)).toEqual([401, 401]);
            });
        }
    }
);

/** The client id the stubbed Google token is made for. */
const GOOGLE_CLIENT_ID = 'held-google-client';

describe.each(SESSION_MODES)(
    'an OAuth sign-in overtaken by an end of the sessions, in %s mode',
    (mode) => {
        let signing: Awaited<ReturnType<typeof generateKeyPair>>;

        beforeAll(async () => {
            signing = await generateKeyPair('RS256');
        });

        beforeEach(() => {
            setEnvironment({
                NODE_SESSION_MODE: mode,
                NODE_CORS_ORIGIN: FRONTEND,
                NODE_URL: 'https://api.example/',
                NODE_FRONTEND_URL: FRONTEND,
                NODE_MAIL_TRANSPORT: 'outbox',
                NODE_OAUTH_GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID,
                NODE_OAUTH_GOOGLE_CLIENT_SECRET: 'held-google-secret'
            });
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        /** A Google sign-in up to its callback: the provider is stubbed, the callback not yet sent. */
        const googleCallback = async () => {
            const idToken = await new SignJWT({
                iss: 'https://accounts.google.com',
                aud: GOOGLE_CLIENT_ID,
                sub: 'google-held-subject',
                email: 'held@example.com',
                email_verified: true
            })
                .setProtectedHeader({ alg: 'RS256' })
                .setIssuedAt()
                .setExpirationTime('1h')
                .sign(signing.privateKey);
            jest.spyOn(globalThis, 'fetch').mockImplementation(() =>
                Promise.resolve(
                    Response.json({ access_token: 'g', token_type: 'Bearer', id_token: idToken })
                )
            );
            const started = await api().get('/account/oauth/google');
            const state = new URL(started.headers.location).searchParams.get('state') ?? '';
            const cookies = cookieHeader(started, '__Host-oauth_state', '__Host-oauth_verifier');
            return () =>
                api()
                    .get(
                        `/account/oauth/google/callback?code=a-code&state=${state}&iss=https%3A%2F%2Faccounts.google.com`
                    )
                    .set('Cookie', cookies);
        };

        it('answers provider_error, stores no row and logs no error when they end before the session is issued', async () => {
            const send = await googleCallback();
            const errors = jest.spyOn(logger, 'error');
            // The account is found or made, then the sessions end before the session is issued.
            const hold = gated();
            const signInOrCreate = oauthService.loginOrCreateFromOAuth;
            jest.spyOn(oauthService, 'loginOrCreateFromOAuth').mockImplementationOnce(
                hold.after(signInOrCreate)
            );

            const callback = send().then((response) => response);
            await hold.reached;
            const created = await userRepository.findOne({ email: 'held@example.com' });
            if (!created) throw new Error('setup failed: the sign-in made no account');
            await endSessions('logout-all', created.id);
            hold.release();
            const answered = await callback;

            expect(answered.status).toBe(302);
            expect(answered.headers.location).toContain('error=provider_error');
            expect(await sessionRowsOf(created.id)).toEqual([]);
            expect(errors).not.toHaveBeenCalled();
        });

        it('hands out nothing usable when held at the row insert while a password reset completes', async () => {
            // A first sign-in makes the account, so the reset has someone to act on.
            const first = await googleCallback();
            await first();
            const created = await userRepository.findOne({ email: 'held@example.com' });
            if (!created) throw new Error('setup failed: the sign-in made no account');

            const { reset, answered } = await heldWhileResetCompletes(
                { id: created.id, email: created.email },
                await googleCallback()
            );

            expect(reset).toBeLessThan(300);
            const response = answered as Awaited<ReturnType<typeof signInAs>>['response'];
            // In jwt mode the access token is refused after the row; a cookie is handed out, dead.
            const refused = mode === 'jwt';
            expect(response.headers.location.includes('error=provider_error')).toBe(refused);
            expect(
                refused ? [] : [await cookieStatus(cookieHeader(response, '__Host-session'), mode)]
            ).toEqual(refused ? [] : [401]);
        });
    }
);

describe.each(SESSION_MODES)('a factor change whose re-mint is held, in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({
            NODE_SESSION_MODE: mode,
            NODE_CORS_ORIGIN: FRONTEND,
            NODE_MAIL_TRANSPORT: 'outbox'
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('leaves no session when the sessions end again before the re-mint', async () => {
        const { user, owner } = await account(mode);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Origin', FRONTEND)
            .set(owner.headers)
            .send();
        // The re-mint follows the change: hold it there, so the sessions can end once more first.
        const remintGate = gate();
        const reached = gate();
        const strategy = activeStrategy();
        const remint = strategy.remint.bind(strategy);
        jest.spyOn(strategy, 'remint').mockImplementationOnce((...args) => {
            reached.open();
            return remintGate.promise.then(() => remint(...args));
        });

        const confirm = api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Origin', FRONTEND)
            .set(owner.headers)
            .send({ code: await codeFor(setup.body.secret as string, 0) })
            .then((response) => response);
        await reached.promise;
        await endSessions('logout-all', user.id);
        remintGate.open();
        const answered = await confirm;

        // The change landed and answers 200; the re-mint was refused (logged), so no session exists.
        expect(answered.status).toBe(200);
        expect(await sessionRowsOf(user.id)).toEqual([]);
    });

    it('cannot lower an epoch another move stored while its own was being made', async () => {
        const { user, owner } = await account(mode);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Origin', FRONTEND)
            .set(owner.headers)
            .send();
        const ahead = new Date(Date.now() + 3_600_000);
        // Another move stores `ahead` inside the change's transaction, before the change's own bump.
        const realBump = userRepository.bumpSessionEpoch.bind(userRepository);
        jest.spyOn(userRepository, 'bumpSessionEpoch').mockImplementationOnce((...args) =>
            realBump(user.id, ahead, args[2]).then(() => realBump(...args))
        );

        const confirmed = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Origin', FRONTEND)
            .set(owner.headers)
            .send({ code: await codeFor(setup.body.secret as string, 0) });

        expect(confirmed.status).toBe(200);
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.tokensValidAfter?.getTime()).toBeGreaterThan(ahead.getTime());
        // A credential made in between holds `ahead`: the next logout everywhere must end later than that.
        const endedAt = await accountUserService.bumpSessionEpoch(user.id, new Date());
        expect(endedAt.getTime()).toBeGreaterThan(ahead.getTime());
    });
});
