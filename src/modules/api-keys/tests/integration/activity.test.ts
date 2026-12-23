/**
 * @module
 * Using an API key is the key's own activity, nobody else's: it stamps the key's `lastUsedAt`, at
 * most once a minute so a busy key does not write on every request, and never counts as its
 * creator being active, so the inactivity reaper treats the creator's account on its own schedule.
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
        analyticsConsent: false,
        sessionEpoch: 0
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

    it("is not its creator's activity: the creator stays a candidate for the inactivity warning", async () => {
        freezeDate();
        const { user, keyId, secret } = await mintedKey();
        const created = Date.now();
        advanceDate(3 * DAY_MS);

        const resolution = await resolveCredential('api_key', secret);
        // The key's own stamp is fire-and-forget: once it landed, any stamp on the creator would have too.
        await eventually(() => keyStampOf(keyId).then((stamp) => stamp !== undefined));
        const idleSince = new Date(created + DAY_MS);
        const candidates = await userRepository.findInactiveUnwarned(idleSince);

        expect(resolution).toHaveProperty('ok');
        expect(candidates.map((candidate) => candidate.id)).toContain(user.id);
    });

    it('stamps its own last use at most once a minute, and again once the minute has passed', async () => {
        freezeDate();
        const { keyId, secret } = await mintedKey();
        const keyWrites = jest.spyOn(apiKeyRepository, 'touchLastUsed');
        const start = Date.now();

        await resolveCredential('api_key', secret);
        await eventually(() => keyStampOf(keyId).then((stamp) => stamp?.getTime() === start));
        await resolveCredential('api_key', secret);

        expect(keyWrites).toHaveBeenCalledTimes(1);

        advanceDate(61_000);
        await resolveCredential('api_key', secret);
        await eventually(() =>
            keyStampOf(keyId).then((stamp) => stamp?.getTime() === start + 61_000)
        );

        expect(keyWrites).toHaveBeenCalledTimes(2);
    });
});
