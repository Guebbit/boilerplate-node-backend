/**
 * @module
 * The `personal-tokens` module's slice of the demo dataset: one live token of the demo customer, so
 * their account page opens on a token to list and revoke. Deleting the module deletes this file
 * with it.
 *
 * Secret:  random and never kept: only its hash is stored, so nobody can call the app with this
 *          token. It exists to be listed and revoked.
 *
 * @see docs/build/demo-profile.md#how-a-scenario-is-built
 */

import { Types } from 'mongoose';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { SEED_USER_ID } from '@scenarios/accounts';
import { type SeedOutcome, insertIfAbsent } from '@scenarios/seed';
import { mintPersonalToken } from '@modules/personal-tokens/credentials';
import { personalTokenRepository } from '@modules/personal-tokens/repository';
import { DAY_MS } from '@domain-primitives/time';

/** The pinned id, so a journey or a screenshot can name the row rather than search for it. */
const SEED_PERSONAL_TOKEN_ID = '65e1a0000000000000000f02';

/** Seed the customer's token. Collected into `moduleFixtures` (`./module-fixtures`); run by the furnished seed. */
const seedPersonalTokenCollection = (): Promise<SeedOutcome[]> => {
    const { publicPrefix, hash } = mintPersonalToken();

    return insertIfAbsent(personalTokenRepository, {
        _id: new Types.ObjectId(SEED_PERSONAL_TOKEN_ID),
        tenant: DEPLOYMENT_TENANT_ID,
        userId: SEED_USER_ID,
        name: 'My locale script',
        publicPrefix,
        hash,
        permissions: ['read:Locale'],
        // The demo token is not made by a session: it starts at the seed, as a login of that moment would.
        sessionAuthTime: Math.floor(Date.now() / 1000),
        expiresAt: new Date(Date.now() + 90 * DAY_MS)
    }).then((outcome) => [outcome]);
};

/**
 * This module's entry in the fixture table. Picked up by `npm run regenerate`
 * (`scenarios/module-fixtures.generated.ts`), so deleting this file deletes the entry.
 */
export const moduleFixture = { seed: seedPersonalTokenCollection };
