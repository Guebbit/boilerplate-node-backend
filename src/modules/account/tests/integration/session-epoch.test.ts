/**
 * @module
 * The session epoch (`tokensValidAfter`): a token minted before it is refused, access and refresh
 * alike, and each "I may be compromised" event moves it. Real clock throughout: the claim and the
 * epoch both compare in whole seconds, so a case that needs "before the bump" waits one.
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { cookieHeader } from '@tests/cookies';
import { accountUserService } from '@modules/users/friends/account';
import { accountService } from '../../services';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import { plantToken, sessionRowsOf, tokenRowsOf } from '../factories';

setupTestDb();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
});

/** One second and a little: enough for every `auth_time` already minted to fall before an epoch set now. */
const PAST_THE_SECOND_MS = 1100;

/** Sleeps, so the next token is stamped in a later whole second than the last one. */
const nextSecond = (): Promise<void> =>
    new Promise((resolve) => {
        setTimeout(resolve, PAST_THE_SECOND_MS);
    });

/** A login: the access token, and the refresh cookie as a `Cookie` header. */
const loginAs = async (email: string) => {
    const response = await api().post('/account/login').send({ email, password: PLAIN_PASSWORD });
    return {
        bearer: `Bearer ${response.body.token as string}`,
        cookie: cookieHeader(response, '__Host-session')
    };
};

/** `GET /account` with a bearer: 200 while the token is live, 401 once it is not. */
const statusWith = (bearer: string): Promise<number> =>
    api()
        .get('/account')
        .set('Authorization', bearer)
        .then((response) => response.status);

describe('a token minted before the epoch', () => {
    it('is refused as an access token', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const { bearer } = await loginAs(user.email);
        expect(await statusWith(bearer)).toBe(200);

        await accountUserService.bumpSessionEpoch(
            user.id,
            new Date(Date.now() + PAST_THE_SECOND_MS)
        );

        expect(await statusWith(bearer)).toBe(401);
    });

    it('is refused at /refresh too, even though the refresh token is still stored', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const { cookie } = await loginAs(user.email);

        await accountUserService.bumpSessionEpoch(
            user.id,
            new Date(Date.now() + PAST_THE_SECOND_MS)
        );

        const refresh = await api().post('/account/refresh').set('Cookie', cookie);
        expect(refresh.status).toBe(401);
    });

    it('is not undone by an older bump arriving late', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const later = new Date(Date.now() + 60_000);

        await accountUserService.bumpSessionEpoch(user.id, later);
        await accountUserService.bumpSessionEpoch(user.id, new Date());

        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.tokensValidAfter).toEqual(later);
    });
});

describe('the events that move the epoch', () => {
    it('a password change keeps the caller working and kills every other device', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);
        await nextSecond();

        const change = await api()
            .post('/account/password')
            .set('Authorization', caller.bearer)
            .set('Cookie', caller.cookie)
            .send({
                currentPassword: PLAIN_PASSWORD,
                password: REPLACEMENT_PASSWORD,
                passwordConfirm: REPLACEMENT_PASSWORD
            });

        expect(change.status).toBe(200);
        expect(await statusWith(other.bearer)).toBe(401);
        // The caller's own old access token died with the epoch; the re-minted session works.
        expect(await statusWith(caller.bearer)).toBe(401);
        expect(await statusWith(`Bearer ${change.body.token as string}`)).toBe(200);
        const refresh = await api()
            .post('/account/refresh')
            .set('Cookie', cookieHeader(change, '__Host-session'));
        expect(refresh.status).toBe(200);
    });

    it('logout-all signs the caller out too, with no re-mint', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const caller = await loginAs(user.email);
        await nextSecond();

        const response = await api()
            .delete('/account/sessions')
            .set('Authorization', caller.bearer)
            .set('Cookie', caller.cookie);

        expect(response.status).toBe(204);
        expect(await statusWith(caller.bearer)).toBe(401);
        expect(response.headers['set-cookie']).toEqual(
            expect.arrayContaining([expect.stringMatching(/^__Host-session=;/)])
        );
    });

    it('logout-all refuses when the revocation fails, clearing no cookie and ending nothing', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);
        // The guard reads the account first; the service's own read is the second call.
        const read = accountUserService.findAuthenticatableById.bind(accountUserService);
        jest.spyOn(accountUserService, 'findAuthenticatableById')
            .mockImplementationOnce(read)
            .mockRejectedValueOnce(new Error('datastore down'));

        const response = await api()
            .delete('/account/sessions')
            .set('Authorization', caller.bearer)
            .set('Cookie', caller.cookie);

        expect(response.status).toBeGreaterThanOrEqual(500);
        expect(response.headers['set-cookie']).toBeUndefined();
        expect(await statusWith(other.bearer)).toBe(200);
    });

    it('a plain logout leaves the other devices alone', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);
        await nextSecond();

        await api()
            .post('/account/logout')
            .set('Authorization', caller.bearer)
            .set('Cookie', caller.cookie);

        expect(await statusWith(other.bearer)).toBe(200);
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.tokensValidAfter).toBeUndefined();
    });

    it('arming a 2FA factor kills the other sessions, and the actor re-mints its refresh cookie', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', caller.bearer)
            .send();
        await nextSecond();

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', caller.bearer)
            .send({ code: await codeFor(setup.body.secret as string, 0) });

        expect(confirm.status).toBe(200);
        expect(await statusWith(other.bearer)).toBe(401);
        const refresh = await api()
            .post('/account/refresh')
            .set('Cookie', cookieHeader(confirm, '__Host-session'));
        expect(refresh.status).toBe(200);
        // The other device's refresh token is gone, not just its access token.
        const stale = await api().post('/account/refresh').set('Cookie', other.cookie);
        expect(stale.status).toBe(401);
    });

    it('a completed password reset purges pending one-time tokens and challenges, not just sessions', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        for (const type of ['password', 'verify', 'email-change', 'mfa-challenge'] as const)
            await plantToken(user.id, type, `pending-${type}`, { ttlMs: 3_600_000 });

        const response = await api().post('/account/password/reset/confirm').send({
            token: 'pending-password',
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        });

        expect(response.status).toBe(204);
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(await tokenRowsOf(user.id)).toEqual([]);
        expect(await sessionRowsOf(user.id)).toEqual([]);
        expect(stored?.tokensValidAfter).toBeInstanceOf(Date);
    });

    it('re-authenticating retires the refresh token it was given', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const caller = await loginAs(user.email);

        const response = await api()
            .post('/account/reauth')
            .set('Authorization', caller.bearer)
            .set('Cookie', caller.cookie)
            .send({ method: 'password', password: PLAIN_PASSWORD });

        expect(response.status).toBe(200);
        expect(await sessionRowsOf(user.id)).toHaveLength(1);
        // The old cookie no longer refreshes; the new one does.
        const stale = await api().post('/account/refresh').set('Cookie', caller.cookie);
        expect(stale.status).toBe(401);
    });
});

/** An account whose address was changed away from `old@example.com`, with the undo link live. */
const changedAccount = async () => {
    const user = await createUser({ verifiedAt: new Date(), email: 'new@example.com' });
    await userRepository.updateMany(
        { _id: user.id },
        { $set: { previousEmail: 'old@example.com' } }
    );
    await plantToken(user.id, 'email-change-undo', 'undo-me', { ttlMs: 3_600_000 });
    return user;
};

/** A promise someone else settles: `open` resolves it. */
const deferred = () => {
    const opener = { open: () => undefined };
    const promise = new Promise<undefined>((resolve) => {
        opener.open = () => {
            resolve(undefined);
        };
    });
    return { promise, open: () => opener.open() };
};

/**
 * Holds the password save open until `release` is called, the way a slow argon2 hash does, and
 * says when the save has been reached.
 */
const holdSaveOpen = () => {
    const gate = deferred();
    const arrived = deferred();
    const original = accountUserService.setPassword.bind(accountUserService);
    jest.spyOn(accountUserService, 'setPassword').mockImplementation((...args) => {
        arrived.open();
        return gate.promise.then(() => original(...args));
    });
    return { release: gate.open, arrived: arrived.promise };
};

/** A password change from a live session, started and not yet awaited. */
const startChange = async () => {
    const user = await createUser({ verifiedAt: new Date() });
    const caller = await loginAs(user.email);
    const change = api()
        .post('/account/password')
        .set('Authorization', caller.bearer)
        .set('Cookie', caller.cookie)
        .send({
            currentPassword: PLAIN_PASSWORD,
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD
        })
        .then((response) => response);
    return { user, change };
};

describe('the moment a password change cuts the old sessions off', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('refuses a login that checked the old password while the save was open, and minted after it', async () => {
        const hold = holdSaveOpen();
        const { user, change } = await startChange();
        await hold.arrived;

        // The login's proof is read inside the save; its mint waits until the change has landed.
        const mintGate = deferred();
        const checked = deferred();
        const verify = accountService.login.bind(accountService);
        jest.spyOn(accountService, 'login').mockImplementation((...args) =>
            verify(...args).then((result) => {
                checked.open();
                return mintGate.promise.then(() => result);
            })
        );
        const late = api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD })
            .then((response) => response);
        await checked.promise;
        hold.release();
        const changed = await change;
        mintGate.open();
        const outcome = await late;

        expect(changed.status).toBe(200);
        // The mint guard throws on a stale proof (`StaleProofError`, a 500 today): no session either way.
        expect(outcome.status).not.toBe(200);
        // Only the caller's own re-minted session is left.
        expect(await sessionRowsOf(user.id)).toHaveLength(1);
    });

    it('announces a cutoff after every moment inside the save, so a token made then is revoked', async () => {
        const hold = holdSaveOpen();
        const { change } = await startChange();
        await hold.arrived;
        const duringSave = new Date();
        await nextSecond();
        hold.release();
        const changed = await change;
        await settleOutboxNudges();
        const announced = await outboxEventModel.find({ name: 'account.sessions_revoked' }).lean();
        const [first] = announced;
        const { endedAt } = first?.payload as { endedAt: string };

        expect(changed.status).toBe(200);
        expect(new Date(endedAt).getTime()).toBeGreaterThan(duringSave.getTime());
    });
});

describe('"this wasn\'t me" ends the sessions before it touches the address', () => {
    it('refuses every old token even when the old address was taken meanwhile (409)', async () => {
        const user = await changedAccount();
        await createUser({ verifiedAt: new Date(), email: 'old@example.com', username: 'taker' });
        const thief = await loginAs(user.email);
        await nextSecond();

        const response = await api().post('/account/email-change/undo').send({ token: 'undo-me' });

        expect(response.status).toBe(409);
        expect(await statusWith(thief.bearer)).toBe(401);
        const refresh = await api().post('/account/refresh').set('Cookie', thief.cookie);
        expect(refresh.status).toBe(401);
    });

    it('announces the revoke with its own reason, even when the restore fails', async () => {
        const user = await changedAccount();
        await createUser({ verifiedAt: new Date(), email: 'old@example.com', username: 'taker' });

        await api().post('/account/email-change/undo').send({ token: 'undo-me' });
        await settleOutboxNudges();

        const rows = await outboxEventModel.find({ name: 'account.sessions_revoked' }).lean();
        expect(rows.map((row) => row.payload)).toEqual([
            { userId: user.id, reason: 'email-change-undo', endedAt: expect.any(String) }
        ]);
    });
});

describe('a credential change moves the epoch in its own write', () => {
    // The bump is made to fail: only a change that no longer depends on it can still end the sessions.
    beforeEach(() => {
        jest.spyOn(accountUserService, 'bumpSessionEpoch').mockRejectedValue(
            new Error('bump failed')
        );
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('email-change confirm', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { pendingEmail: 'confirmed@example.com' } }
        );
        await plantToken(user.id, 'email-change', 'confirm-me', { ttlMs: 3_600_000 });
        await nextSecond();

        const response = await api()
            .post('/account/email-change/confirm')
            .send({ token: 'confirm-me' });

        expect(response.status).toBe(204);
        expect(await statusWith(other.bearer)).toBe(401);
    });

    it('2FA confirm', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', caller.bearer)
            .send();
        await nextSecond();

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', caller.bearer)
            .send({ code: await codeFor(setup.body.secret as string, 0) });

        expect(confirm.status).toBe(200);
        expect(await statusWith(other.bearer)).toBe(401);
    });
});
