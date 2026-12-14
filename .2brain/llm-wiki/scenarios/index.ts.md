---
source: scenarios/index.ts
source_sha256: ae31a766a7c1ec55916157aa1661833c470038f5ae1032e71846a271a571eda7
context_sha256: a14a401ecfd357166751bc8c915a02313bbab85f7e7a97915fa7a3ce84658f10
generated_at: 2026-12-14T07:02:57.478006+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/index.ts

## Purpose

The scenario registry. It defines every named, whole-database state the repo can seed: `blank`, plus each `scenarios/<name>.scenario.ts` file, which reaches this module through `./scenarios.generated`. Scenario files import their module's repository, model and factories directly, never the reverse, so a production image can omit the whole folder without `src/` noticing.

## Key elements

- `Scenario` (internal interface): has `seed()`, which writes the starting rows into an empty database and returns `SeedOutcome[]`. It also has `subjects`, a name-to-row-id map for the rows the seed pinned.
- `SCENARIOS` (internal): the spread of `scenarioFixtures` plus `blank: { seed: seedBlank, subjects: {} }`. It is checked with `satisfies Record<string, Scenario>`.
- `ScenarioName`: type, `keyof typeof SCENARIOS`.
- `isScenarioName(name)`: type guard using `Object.hasOwn`. It narrows an unvalidated string from argv or a request body to `ScenarioName`, so callers need no `as` cast.
- `DEFAULT_SCENARIO`: `'furnished'` if the registry has it, otherwise `'blank'`. It is derived, so deleting a scenario file needs no edit here.
- `buildScenario(name)`: runs the scenario's `seed()` and resolves to its `subjects` map.
- `moduleFixtures`: re-exported from `./module-fixtures`.

## Relationships

- `scenarios/blank.ts`: supplies `seedBlank`, used for the built-in `blank` entry.
- `scenarios/module-fixtures.ts`: source of the `moduleFixtures` re-export.
- `scenarios/seed.ts`: supplies the `SeedOutcome` type, which is imported by type only.
- `scenarios/apply.ts` and `scenarios/support/demo.ts`: the two consumers that walk this registry. They index it instead of using a hand-rolled ternary. `apply.ts` also holds a compile-time twin of the module registry, which rejects a `moduleFixtures` entry whose name `enabledModules` doesn't also carry.
- `tests/unit/scenarios/default-scenario.test.ts` and `tests/integration/scenarios/furnished.test.ts`: tests tied to the default scenario and to `furnished`. They are neighbors in the graph, and this file doesn't reference them.

## Notes

- `buildScenario` assumes the database is already empty. The caller is responsible for emptying it.
- This file can't check the `moduleFixtures` / `enabledModules` agreement itself. Per `eslint.config.ts`'s boundaries, only `apply.ts` and `run-server.ts` may reach `src/modules.ts`.
- A new scenario is added in one place, as a `scenarios/<name>.scenario.ts` file picked up via `./scenarios.generated`. The generated file isn't shown here.
