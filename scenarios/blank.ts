/**
 * @module
 * The `blank` scenario: harness infrastructure only — the `moduleFixtures` entries marked
 * `baseline` and nothing else. Behaviour e2e specs that create what they assert restore into this
 * instead of `furnished`.
 */

import type { SeedOutcome } from '@scenarios/seed';
import { asWaveEntries, baselineModuleFixtures } from './module-fixtures';
import { runInWaves } from './waves';

/**
 * Seed `blank`. Read by `scenarios/index.ts`'s `SCENARIOS` registry; never called directly.
 *
 * Reading the baseline set off `module-fixtures.ts` rather than listing it by hand here is what
 * keeps `blank` in step with `furnished` without either scenario importing the other.
 */
export const seedBlank = (): Promise<SeedOutcome[]> =>
    runInWaves(asWaveEntries(baselineModuleFixtures())).then((baseline) => baseline.flat());
