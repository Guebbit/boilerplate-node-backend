/**
 * @module
 * The seed's access model: the shop, and the accounts of `scenarios/accounts.ts` placed in it.
 * Apart from `accounts.ts` because this half drives the `access` module and that file is only ids
 * and logins, which a build with no module (the generated client collections) still reads.
 *
 * @see docs/build/demo-profile.md#the-named-accounts
 */

import { accessService } from '@modules/access';
import { seedMembership } from '@modules/access/tests/factories';
import { personas, PERSONA_NAMES } from './personas-schema';
import { SEED_IDS } from './accounts';

/**
 * The whole access model, seeded: one shop, the presets, and the seed accounts placed in it.
 * Called by both the furnished seed and `seedBlank` — the two scenarios agree on who these accounts are.
 *
 * Each account's memberships are `personas.yaml`'s. `admin` is the shop's owner AND the
 * installation's operator — two memberships, because they are two jobs; every other account
 * holds at most one, so each can be logged into and tried on its own. A customer holds none: it
 * is computed from `verifiedAt`, never granted.
 */
export const seedAccessModel = (): Promise<void> =>
    accessService
        .bootstrapAccess('The Demo Shop')
        .then((tenant) =>
            Promise.all(
                PERSONA_NAMES.flatMap((name) =>
                    personas.accounts[name].memberships.map(({ scope, role }) =>
                        seedMembership(
                            SEED_IDS[name],
                            scope === 'tenant' ? String(tenant._id) : null,
                            scope,
                            role
                        )
                    )
                )
            )
        )
        .then(() => undefined);
