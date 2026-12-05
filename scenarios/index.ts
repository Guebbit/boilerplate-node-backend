/**
 * @module
 * The scenario registry: every named, whole-database state this repo knows how to seed — `blank`,
 * plus each `scenarios/<name>.scenario.ts` file (`./scenarios.generated`). Every file in this folder
 * imports its
 * module's repository, model and factories directly (never the other way), so a production image
 * can omit this whole folder and nothing under `src/` notices.
 *
 * Walked by `support/demo.ts` and `scenarios/apply.ts` — neither of which imports a module for any
 * other reason. `apply.ts` holds a compile-time twin of the module registry, refusing a
 * `moduleFixtures` entry whose name `enabledModules` does not also carry — this file cannot check
 * that itself, since only `apply.ts` and `run-server.ts` may reach `src/modules.ts`
 * (`eslint.config.ts`'s boundaries).
 *
 * @see docs/build/demo-profile.md#how-a-scenario-is-built
 */

import { seedBlank } from './blank';
import { scenarioFixtures } from './scenarios.generated';
import type { SeedOutcome } from '@scenarios/seed';

export { moduleFixtures } from './module-fixtures';

/** One named, whole-database state: the rows it starts from. */
interface Scenario {
    /** Write the starting rows. Assumes an empty database — the caller owns emptying it. */
    seed: () => Promise<SeedOutcome[]>;

    /** Guarantee name → row id, for the rows {@link Scenario.seed} pinned rather than produced. */
    subjects: Readonly<Record<string, string>>;
}

/**
 * The named, whole-database scenarios this repo can seed. `scenarios/apply.ts` and
 * `support/demo.ts` both index this instead of a hand-rolled ternary, so a new scenario is added
 * in exactly one place.
 */
const SCENARIOS = {
    ...scenarioFixtures,
    blank: { seed: seedBlank, subjects: {} }
} satisfies Record<string, Scenario>;

/** A name {@link SCENARIOS} actually knows how to seed. */
export type ScenarioName = keyof typeof SCENARIOS;

/**
 * Whether `name` is one {@link SCENARIOS} carries, narrowing it to {@link ScenarioName}.
 *
 * The registry owns this rather than each caller repeating `Object.hasOwn` and then casting: a
 * bare `Object.hasOwn` narrows the TABLE, never the string handed in, so every caller that skipped
 * this needed an `as ScenarioName` to say what it had already proved. Stated once, as a type
 * guard, the callers need no cast at all.
 *
 * @param name - an unvalidated scenario name, from argv or a request body
 */
export const isScenarioName = (name: string): name is ScenarioName =>
    Object.hasOwn(SCENARIOS, name);

/**
 * The scenario every caller falls back to when none was named: `furnished` (every present
 * module's fixtures, no history) while the repo carries one, else `blank`. Derived, so deleting a
 * scenario file needs no edit here.
 */
export const DEFAULT_SCENARIO: ScenarioName = ['furnished'].find(isScenarioName) ?? 'blank';

/**
 * Seed a scenario into the CURRENTLY EMPTY database.
 *
 * @param name - which scenario
 * @returns every subject the scenario offers: the ids its seed pinned
 */
export const buildScenario = (name: ScenarioName): Promise<Readonly<Record<string, string>>> => {
    const { seed, subjects }: Scenario = SCENARIOS[name];

    return seed().then(() => subjects);
};
