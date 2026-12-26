/**
 * @module
 * The session epoch (`tokensValidAfter`): a token minted before it is refused, access and refresh
 * alike, and each "I may be compromised" event moves it. Real clock throughout: every bump stores
 * a value later than the one before it, so a case needs no wait to land after another.
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { cookieHeader } from '@tests/cookies';
import { accountUserService } from '@modules/users/friends/account';
import { accountService } from '../../services';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import { markDomainEventsWired, onDomainEvent, resetDomainEvents } from '@kernel/events';
import { logger } from '@infrastructure/adapters/logger';
import { verificationTokenRepository } from '../../repository';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import {
    holdRestoreOpen,
    plantToken,
    sessionRowsOf,
    tokenRowsOf,
    tokenTypesOf
} from '../factories';

setupTestDb();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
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

        await accountUserService.bumpSessionEpoch(user.id, new Date());

        expect(await statusWith(bearer)).toBe(401);
    });

    it('is refused at /refresh too, even though the refresh token is still stored', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const { cookie } = await loginAs(user.email);

        await accountUserService.bumpSessionEpoch(user.id, new Date());

        const refresh = await api().post('/account/refresh').set('Cookie', cookie);
        expect(refresh.status).toBe(401);
    });

    it('is not undone by an older bump arriving late', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const later = new Date(Date.now() + 60_000);

        await accountUserService.bumpSessionEpoch(user.id, later);
        const second = await accountUserService.bumpSessionEpoch(user.id, new Date());

        // A move that arrives late is not lost, and never lowers the epoch: it lands a millisecond on.
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.tokensValidAfter).toEqual(new Date(later.getTime() + 1));
        expect(second).toEqual(new Date(later.getTime() + 1));
    });
});

describe('the events that move the epoch', () => {
    it('a password change keeps the caller working and kills every other device', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);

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
        // The mint guard throws on a stale proof (`StaleProofError`): the plain 401, no session.
        expect(outcome.status).toBe(401);
        // Only the caller's own re-minted session is left.
        expect(await sessionRowsOf(user.id)).toHaveLength(1);
    });

    it('announces a cutoff after every moment inside the save, so a token made then is revoked', async () => {
        const hold = holdSaveOpen();
        const { change } = await startChange();
        await hold.arrived;
        const duringSave = new Date();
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

/** The `account.sessions_revoked` rows stored, oldest first. */
const revokeRows = () =>
    outboxEventModel.find({ name: 'account.sessions_revoked' }).sort({ createdAt: 1 }).lean();

/** The epoch the account holds now, as the event spells it. */
const storedEpoch = (userId: string): Promise<string | undefined> =>
    userRepository
        .findByIdWithCredentials(userId)
        .then((account) => account?.tokensValidAfter?.toISOString());

/** The one row an undo announced for this account, at the epoch it stored. */
const undoRevocation = async (userId: string) => ({
    userId,
    reason: 'email-change-undo',
    endedAt: await storedEpoch(userId)
});

/** `POST /account/email-change/undo` with the planted link. */
const undo = () => api().post('/account/email-change/undo').send({ token: 'undo-me' });

/** The old address has another owner now, so the restore answers 409. */
const takeOldAddress = () =>
    createUser({ verifiedAt: new Date(), email: 'old@example.com', username: 'taker' });

describe('"this wasn\'t me" ends the sessions with the restore', () => {
    let release: (() => void) | undefined;

    afterEach(() => {
        // A failed case must not leave the held transaction open, or its listener wired.
        release?.();
        jest.restoreAllMocks();
        resetDomainEvents();
    });

    it('refuses every old token even when the old address was taken meanwhile (409)', async () => {
        const user = await changedAccount();
        await takeOldAddress();
        const thief = await loginAs(user.email);

        const response = await undo();

        expect(response.status).toBe(409);
        expect(await statusWith(thief.bearer)).toBe(401);
        const refresh = await api().post('/account/refresh').set('Cookie', thief.cookie);
        expect(refresh.status).toBe(401);
    });

    it('announces the revoke only once the address is restored', async () => {
        const user = await changedAccount();
        await plantToken(user.id, 'email-change', 'confirm-me');
        const hold = holdRestoreOpen();
        release = hold.release;
        const pending = undo().then((response) => response);
        await hold.arrived;

        // A row here could be delivered now, and its mail would go to the refused address.
        expect(await revokeRows()).toEqual([]);
        // The confirmation link is already dead: it would swap the refused address back in.
        expect(await tokenTypesOf(user.id)).not.toContain('email-change');

        hold.release();
        const response = await pending;

        expect(response.status).toBe(204);
        const rows = await revokeRows();
        expect(rows.map((row) => row.payload)).toEqual([await undoRevocation(user.id)]);
    });

    it('restores the address and ends the sessions when the pending links cannot be purged', async () => {
        const user = await changedAccount();
        const thief = await loginAs(user.email);
        jest.spyOn(verificationTokenRepository, 'removeOfTypes').mockRejectedValueOnce(
            new Error('tokens down')
        );

        const response = await undo();

        expect(response.status).toBe(204);
        expect(await statusWith(thief.bearer)).toBe(401);
        const restored = await userRepository.findByIdWithCredentials(user.id);
        expect(restored?.email).toBe('old@example.com');
    });

    it('announces the revoke even when the restore fails, and the retry restores the address', async () => {
        const user = await changedAccount();
        const taker = await takeOldAddress();

        await undo();

        const rows = await revokeRows();
        expect(rows.map((row) => row.payload)).toEqual([await undoRevocation(user.id)]);

        // The owner frees the address and follows the same link again.
        await userRepository.updateMany(
            { _id: taker.id },
            { $set: { email: 'elsewhere@example.com' } }
        );
        const retried = await undo();

        expect(retried.status).toBe(204);
        const restored = await userRepository.findByIdWithCredentials(user.id);
        expect(restored?.email).toBe('old@example.com');
    });

    it('ends the sessions all the same when the link vanished after it was found', async () => {
        const user = await changedAccount();
        const thief = await loginAs(user.email);
        // A second click of the same link spent it between the lookup and this spend.
        jest.spyOn(verificationTokenRepository, 'spend').mockResolvedValueOnce(false);

        const response = await undo();

        expect(response.status).toBe(422);
        expect(await statusWith(thief.bearer)).toBe(401);
        const rows = await revokeRows();
        expect(rows.map((row) => row.payload)).toEqual([await undoRevocation(user.id)]);
    });

    it('logs a revoke that fails after a refused restore, and still answers the 409', async () => {
        const user = await changedAccount();
        await takeOldAddress();
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        // The first transaction writes its row and is refused; the one that stands in for it fails.
        const create = outboxEventModel.create.bind(outboxEventModel);
        jest.spyOn(outboxEventModel, 'create')
            .mockImplementationOnce(create)
            .mockRejectedValueOnce(new Error('outbox down'));

        const response = await undo();

        expect(response.status).toBe(409);
        expect(await revokeRows()).toEqual([]);
        expect(logged).toHaveBeenCalledWith(
            expect.objectContaining({ userId: user.id, error: new Error('outbox down') })
        );
    });

    it('is not held back by a subscriber of the address change that fails', async () => {
        await changedAccount();
        markDomainEventsWired();
        onDomainEvent('user.profile_changed', jest.fn().mockRejectedValueOnce(new Error('down')));

        await undo();
        await settleOutboxNudges();

        const changed = await outboxEventModel.find({ name: 'user.profile_changed' }).lean();
        expect(changed).toMatchObject([{ status: 'pending', attempts: 1 }]);
        expect(await revokeRows()).toMatchObject([{ status: 'published' }]);
    });
});

describe('a credential change moves the epoch in its own write', () => {
    // The bump is made to fail: the change then fails with it, and nothing is half-done.
    beforeEach(() => {
        jest.spyOn(userRepository, 'bumpSessionEpoch').mockRejectedValue(new Error('bump failed'));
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
        await plantToken(user.id, 'email-change', 'confirm-me', {
            ttlMs: 3_600_000,
            address: 'confirmed@example.com'
        });

        const response = await api()
            .post('/account/email-change/confirm')
            .send({ token: 'confirm-me' });

        expect(response.status).toBeGreaterThanOrEqual(500);
        // Rolled back: the address is the old one, the link is still live, nobody was signed out.
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.email).toBe(user.email);
        expect(await tokenRowsOf(user.id)).toHaveLength(1);
        expect(await statusWith(other.bearer)).toBe(200);
    });

    it('2FA confirm', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const other = await loginAs(user.email);
        const caller = await loginAs(user.email);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', caller.bearer)
            .send();

        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', caller.bearer)
            .send({ code: await codeFor(setup.body.secret as string, 0) });

        expect(confirm.status).toBeGreaterThanOrEqual(500);
        // Rolled back: no factor armed, nobody was signed out.
        const stored = await userRepository.findByIdWithCredentials(user.id);
        expect(stored?.twoFactorEnabledAt).toBeUndefined();
        expect(await statusWith(other.bearer)).toBe(200);
    });
});
