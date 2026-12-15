---
source: scenarios/index.ts
source_sha256: ae31a766a7c1ec55916157aa1661833c470038f5ae1032e71846a271a571eda7
context_sha256: 4b9c7c12181029e434edb43e71f6c4af845a2d0bc40f6bc00fdc529855901067
generated_at: 2026-12-14T09:50:58.566474+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/index.ts

## Purpose

The scenario registry: every named, whole-database state this repo can seed. That is `blank` plus each `scenarios/<name>.scenario.ts` file, collected through a generated module. Scenario files import their module's repository, model and factories directly, never the reverse. A production image can therefore omit the whole folder without anything under `src/` noticing.

## Key elements

- `Scenario` (internal interface): has `seed()`, which writes the starting rows and assumes an empty database, and `subjects`, a name → row id map for rows the seed pinned rather than produced.
- `SCENARIOS` (internal): `scenarioFixtures` spread together with `{ blank: { seed: seedBlank, subjects: {} } }`, checked with `satisfies Record<string, Scenario>`. A new scenario is added in this one place.
- `ScenarioName`: `keyof typeof SCENARIOS`, the names the registry can seed.
- `isScenarioName(name)`: a type guard backed by `Object.hasOwn`. It narrows an unvalidated string (from argv or a request body) to `ScenarioName`, so callers need no `as` cast.
- `DEFAULT_SCENARIO`: `'furnished'` if the registry carries it, otherwise `'blank'`. It is derived, so deleting a scenario file needs no edit here.
- `buildScenario(name)`: calls the scenario's `seed()` against the currently empty database and resolves to its `subjects`.
- `moduleFixtures`: re-exported from `./module-fixtures`.

## Relationships

- `scenarios/apply.ts` and `scenarios/support/demo.ts` walk this registry. The header comment says neither imports a module for any other reason.
- `scenarios/apply.ts` holds a compile-time twin of the module registry. It rejects a `moduleFixtures` entry whose name `enabledModules` does not also carry. This file cannot check that itself, because the repo's lint boundaries restrict which files may reach the module registry.
- `scenarios/blank.ts` supplies `seedBlank`, used for the `blank` entry.
- `scenarios/module-fixtures.ts` supplies the re-exported `moduleFixtures`.
- `scenarios/seed.ts` supplies the `SeedOutcome` type that `seed()` resolves to.
- `tests/unit/scenarios/default-scenario.test.ts`, `tests/integration/scenarios/furnished.test.ts` and `tests/integration/access.test.ts` are neighbors in the dependency graph. The file content does not show how they use it.

## Notes

- `buildScenario` does not empty the database; the caller owns that.
- `DEFAULT_SCENARIO` only ever looks for `furnished`. Any other scenario name is never a fallback.
