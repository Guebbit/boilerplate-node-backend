/**
 * @module
 * The `furnished` scenario: the access model and every `moduleFixtures` fixture the tree still has,
 * as starting rows only — no history is driven. It is the fallback default (`scenarios/index.ts`)
 * when there is no `shop` scenario, so a cut of the repo without the shop still opens on every
 * present module's fixtures. Discovered by `npm run regenerate` (`scenarios/scenarios.generated.ts`).
 *
 * @see docs/build/demo-profile.md#how-a-scenario-is-built
 */

import type { SeedOutcome } from '@scenarios/seed';
import { seedAccessModel } from './access-model';
import { asWaveEntries, moduleFixtures } from './module-fixtures';
import { runInWaves } from './waves';

/**
 * The STARTING rows: the access model, then every `moduleFixtures` entry, in the fewest sequential
 * waves its `after` graph allows (`./waves`). Nothing can resolve a caller until there is a tenant
 * to be a member of, which is why the access model runs before any of it.
 *
 * Seeded and never driven, a catalogue has an empty shelf — no product carries stock and each
 * takes delivery from a flow run.
 */
const seedFurnished = (): Promise<SeedOutcome[]> =>
    seedAccessModel()
        .then(() => runInWaves(asWaveEntries(moduleFixtures)))
        .then((outcomes) => outcomes.flat());

/** The scenario `scenarios/index.ts` registers under the name `furnished`. */
export const scenario = {
    seed: seedFurnished,
    subjects: {}
};
