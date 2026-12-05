/**
 * @module
 * "The app was removed" is never lost: `account.authenticator_removed` is written in the SAME
 * transaction as the removal that causes it, so it exists exactly when the factor is gone. A
 * transient failure retries the whole unit and still writes one event; a failing insert leaves the
 * factor armed and no event behind. The keys `api-keys` revokes on it prove the event is heard.
 */

import { MongoServerError } from 'mongodb';
import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { credentialOf } from '@tests/credentials';
import { forgetSessionEpoch } from '@tests/session-epoch';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { permissionsOfRole } from '@kernel/permissions';
import apiKeysModule from '@modules/api-keys/module';
import { mint } from '@modules/api-keys/services/api-keys';
import { createUser, userRepository, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import type { TenantCallerContext } from '@types';

setupTestDb();

// Installs the credential resolver, as a real boot does once the module is enabled.
apiKeysModule.onRegistered?.();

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

/** An admin with an armed authenticator app and one live API key minted under it. */
const adminWithAppAndKey = async () => {
    const user = await createUser({ verifiedAt: new Date() }, 'admin');
    const context: TenantCallerContext = {
        caller: {
            id: user.id,
            tenantId: DEPLOYMENT_TENANT_ID,
            scope: 'tenant',
            permissions: permissionsOfRole('admin'),
            unrestricted: false,
            system: false
        },
        analyticsConsent: false
    };
    const minted = await mint(
        {
            name: 'ci',
            permissions: ['read:WebhookSubscription'],
            expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
        },
        context
    );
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

    return {
        user,
        bearer,
        backupCodes: confirm.body.backupCodes as string[],
        secret: minted.data?.secret ?? ''
    };
};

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
    it('writes the event with the removal, and the keys minted under the app are revoked', async () => {
        const { bearer, backupCodes, secret } = await adminWithAppAndKey();
        expect(await credentialOf(secret)).toBeDefined();

        const response = await disable(bearer, backupCodes[0]);
        await settleOutboxNudges();

        expect(response.status).toBe(200);
        expect(await removalEvents()).toBe(1);
        expect(await credentialOf(secret)).toBeUndefined();
    });

    it('retries a transient failure as one unit: one event, one removal', async () => {
        const { user, bearer, backupCodes } = await adminWithAppAndKey();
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
        const { user, bearer, backupCodes } = await adminWithAppAndKey();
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
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        const bearer = `Bearer ${login.body.token as string}`;
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send();
        const confirm = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor((setup.body as { secret: string }).secret, 0) });
        await forgetSessionEpoch(bearer);

        const response = await disable(bearer, (confirm.body.backupCodes as string[])[0]);

        expect(response.status).toBe(200);
        expect(await removalEvents()).toBe(0);
    });
});
