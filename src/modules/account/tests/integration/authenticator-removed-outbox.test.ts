/**
 * @module
 * "The app was removed" is never lost: `account.authenticator_removed` is written in the SAME
 * transaction as the removal that causes it, so it exists exactly when the factor is gone. A
 * transient failure retries the whole unit and still writes one event; a failing insert leaves the
 * factor armed and no event behind; an account with no staff role announces nothing.
 */

import { MongoServerError } from 'mongodb';
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { forgetSessionEpoch } from '@tests/session-epoch';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import { createUser, userRepository, PLAIN_PASSWORD } from '@modules/users/tests/factories';

setupTestDb();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'log' });
});

afterEach(() => {
    jest.restoreAllMocks();
});

/** A failure the driver itself recognises as safe to run the whole transaction again for. */
const transientFailure = (): MongoServerError =>
    new MongoServerError({
        message: 'connection reset, transaction aborted',
        errorLabels: ['TransientTransactionError']
    });

/**
 * Signs `user` in and arms an authenticator app on it through the real enrolment routes.
 *
 * @param user - an account with a verified address and the factory's password
 */
const withApp = async (user: { email: string }) => {
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });
    const bearer = `Bearer ${login.body.token as string}`;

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

    return { bearer, backupCodes: confirm.body.backupCodes as string[] };
};

/** An admin whose authenticator app is armed. */
const adminWithApp = () =>
    createUser({ verifiedAt: new Date() }, 'admin').then((user) =>
        withApp(user).then((app) => ({ user, ...app }))
    );

/** Turns 2FA off with the account's own backup code. */
const disable = (bearer: string, code: string) =>
    api().post('/account/2fa/disable').set('Authorization', bearer).send({ code });

/** When the account became armed, if it is. */
const enabledAtOf = (userId: string) =>
    userRepository.findByIdWithCredentials(userId).then((stored) => stored?.twoFactorEnabledAt);

/** How many removal events the outbox holds. */
const removalEvents = () =>
    outboxEventModel.countDocuments({ name: 'account.authenticator_removed' });

describe('removing the last authenticator app of a staff member', () => {
    it('writes the event with the removal', async () => {
        const { bearer, backupCodes } = await adminWithApp();

        const response = await disable(bearer, backupCodes[0]);
        await settleOutboxNudges();

        expect(response.status).toBe(200);
        expect(await removalEvents()).toBe(1);
    });

    it('retries a transient failure as one unit: one event, one removal', async () => {
        const { user, bearer, backupCodes } = await adminWithApp();
        const write = jest
            .spyOn(userRepository, 'writeTwoFactor')
            .mockRejectedValueOnce(transientFailure());

        const response = await disable(bearer, backupCodes[0]);

        expect(response.status).toBe(200);
        expect(write).toHaveBeenCalledTimes(2);
        expect(await removalEvents()).toBe(1);
        expect(await enabledAtOf(user.id)).toBeUndefined();
    });

    it('leaves the app armed and no event when the outbox insert fails', async () => {
        const { user, bearer, backupCodes } = await adminWithApp();
        jest.spyOn(outboxEventModel, 'create').mockRejectedValueOnce(
            Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })
        );

        const response = await disable(bearer, backupCodes[0]);

        expect(response.status).toBeGreaterThanOrEqual(500);
        expect(await removalEvents()).toBe(0);
        expect(await enabledAtOf(user.id)).toEqual(expect.any(Date));
    });

    it('says nothing when the account holds no staff role', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const { bearer, backupCodes } = await withApp(user);

        const response = await disable(bearer, backupCodes[0]);

        expect(response.status).toBe(200);
        expect(await removalEvents()).toBe(0);
    });
});
