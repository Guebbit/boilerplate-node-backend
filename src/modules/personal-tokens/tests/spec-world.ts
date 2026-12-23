/**
 * @module
 * What `personal-tokens` adds to the sweeps' world: a live token of the account the sweep runs as,
 * for `{id}` on `/account/personal-tokens/` and `/personal-tokens/`.
 *
 * @see docs/build/module-removal.md#what-to-clean-up-by-hand
 */
import type { SpecWorldContribution } from '@tests/spec-world';
import { personalTokenFor } from './factories';

/** A live token owned by the account the sweep runs as. */
export const specWorld: SpecWorldContribution = {
    key: 'personalTokenId',
    seed: (owner) => personalTokenFor(owner.id, ['read:Locale']).then((token) => token.id),
    pathPrefixes: [/^\/account\/personal-tokens\//, /^\/personal-tokens\//],
    personalData: 'personalTokens'
};
