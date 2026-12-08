/**
 * @module
 * The `furnished` scenario: the access model and every `moduleFixtures` fixture the tree still has,
 * as starting rows only. It is the default (`scenarios/index.ts`), so the repo opens on every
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
