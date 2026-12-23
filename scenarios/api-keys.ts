/**
 * @module
 * The `api-keys` module's slice of the demo dataset: one live key owned by the demo editor, so the
 * admin's key list opens on a key whose owner is someone else. Deleting the module deletes this
 * file with it.
 *
 * Secret:  random and never kept: only its hash is stored, so nobody can call the app with this
 *          key. It exists to be listed and revoked.
 *
 * @see docs/build/demo-profile.md#how-a-scenario-is-built
 */

import { Types } from 'mongoose';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { SEED_EDITOR_ID } from '@scenarios/accounts';
import { type SeedOutcome, insertIfAbsent } from '@scenarios/seed';
import { mintApiKey } from '@modules/api-keys/credentials';
import { apiKeyRepository } from '@modules/api-keys/repository';
import { DAY_MS } from '@domain-primitives/time';

/** The pinned id, so a journey or a screenshot can name the row rather than search for it. */
const SEED_API_KEY_ID = '65e1a0000000000000000f01';

/** Seed the editor's key. Collected into `moduleFixtures` (`./module-fixtures`); run by the furnished seed (also behind `shop`). */
const seedApiKeyCollection = (): Promise<SeedOutcome[]> => {
    const { publicPrefix, hash } = mintApiKey();

    return insertIfAbsent(apiKeyRepository, {
        _id: new Types.ObjectId(SEED_API_KEY_ID),
        tenant: DEPLOYMENT_TENANT_ID,
        name: "The editor's content integration",
        publicPrefix,
        hash,
        permissions: ['read:Note'],
        createdByUserId: SEED_EDITOR_ID,
        // An account that never ended its sessions holds epoch 0.
        sessionEpoch: 0,
        expiresAt: new Date(Date.now() + 180 * DAY_MS)
    }).then((outcome) => [outcome]);
};

/**
 * This module's entry in the `shop` fixture table. Picked up by `npm run regenerate`
 * (`scenarios/module-fixtures.generated.ts`), so deleting this file deletes the entry.
 */
export const moduleFixture = { seed: seedApiKeyCollection };
