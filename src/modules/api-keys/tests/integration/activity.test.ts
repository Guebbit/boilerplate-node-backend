/**
 * @module
 * Using an API key is proof of life for the account that minted it: the inactivity reaper reads
 * `lastApiKeyUseAt`, so a key-only account is never mistaken for an idle one. Both stamps are
 * throttled — the key's `lastUsedAt` to a minute, the minter's to a day — so a busy key does not
 * write on every request.
 */

import { advanceDate, freezeDate } from '@tests/clock';
import { eventually } from '@tests/eventually';
import { setupTestDb } from '@tests/setup-test-db';
import apiKeysModule from '@modules/api-keys/module';
import { apiKeyModel } from '@modules/api-keys/model';
import { apiKeyRepository } from '@modules/api-keys/repository';
import { mint } from '@modules/api-keys/services/api-keys';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { resolveCredential } from '@kernel/authentication';
import { permissionsOfRole } from '@kernel/permissions';
import { DAY_MS } from '@domain-primitives/time';
import type { TenantCallerContext } from '@types';

setupTestDb();

// Installs the credential resolver, as a real boot does once the module is enabled.
apiKeysModule.onRegistered?.();

/** The stamp on the account, read straight from the collection. */
const stampOf = (id: string) => userRepository.findById(id).then((user) => user?.lastApiKeyUseAt);

/** The key's own stamp, read straight from the collection. */
const keyStampOf = (id: string) =>
    apiKeyModel
        .findById(id)
        .lean()
        .exec()
        .then((key) => key?.lastUsedAt);

/** An admin and a key they minted. */
const mintedKey = async () => {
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
    return { user, keyId: minted.data?.id ?? '', secret: minted.data?.secret ?? '' };
};

describe('an api key in use', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it('stamps its minter as active', async () => {
        const { user, secret } = await mintedKey();
        expect(await stampOf(user.id)).toBeUndefined();

        const resolution = await resolveCredential(secret);

        expect(resolution).toHaveProperty('ok');
        // The stamp is fire-and-forget: give the write a moment to land.
        let stamp: Date | undefined;
        await eventually(() =>
            stampOf(user.id).then((value) => {
                stamp = value;
                return stamp !== undefined;
            })
        );
        expect(stamp).toBeInstanceOf(Date);
    });

    it('writes each stamp at most once inside its throttle, and again once it has passed', async () => {
        freezeDate();
        const { user, keyId, secret } = await mintedKey();
        const keyWrites = jest.spyOn(apiKeyRepository, 'touchLastUsed');
        const minterWrites = jest.spyOn(userRepository, 'touchApiKeyUse');
        const writes = () => [keyWrites.mock.calls.length, minterWrites.mock.calls.length];
        /** Waits for both detached stamps of a resolve, so no late write lands after the next step. */
        const stampsLandedAt = (keyAt: number, minterAt: number) =>
            eventually(async () => {
                const [key, minter] = [await keyStampOf(keyId), await stampOf(user.id)];
                return key?.getTime() === keyAt && minter?.getTime() === minterAt;
            });
        const start = Date.now();

        await resolveCredential(secret);
        await stampsLandedAt(start, start);
        await resolveCredential(secret);

        expect(writes()).toEqual([1, 1]);

        // A minute later: the key is stamped again, its minter (a day's throttle) is not.
        advanceDate(61_000);
        await resolveCredential(secret);
        await stampsLandedAt(start + 61_000, start);

        expect(writes()).toEqual([2, 1]);

        // A day later: both.
        advanceDate(DAY_MS);
        await resolveCredential(secret);
        await stampsLandedAt(start + 61_000 + DAY_MS, start + 61_000 + DAY_MS);

        expect(writes()).toEqual([3, 2]);
    });
});
