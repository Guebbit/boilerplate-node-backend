---
source: scripts/testing/suites.ts
source_sha256: d1172269c587338c962585def5d909e4a0a7bd9e806afacd7dc4267f3abf4f32
context_sha256: 92e4dd8fd6ffc4ba0884556c116b9230a79357b493813957d5711c022288379a
generated_at: 2026-12-24T23:35:33.950186+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/suites.ts

## Purpose
Defines the test layers that `npm run test:*` scripts pass by name. For each layer it records which jest path patterns the layer owns and whether its files may run side by side. It is a separate file so the layer runner and the staged-tests step can share one table. `run-suite.ts` runs on import, so it can't be imported for that table.

## Key elements
- **`Suite`** is a discriminated union on `serialized`:
  - `serialized: true` carries `fileRetentionMb`, the RSS budgeted for what one file leaves behind in the in-band process. These suites share one in-memory mongod, so their files run one at a time inside a shard.
  - `serialized: false` carries `workerPeakMb`, the measured cold-cache peak of one parallel worker in MB (ts-jest compiling).
  - Both variants carry `patterns`, the jest path patterns in the form each npm script passes them.
- **`SUITES`** is a `Record<string, Suite>` with these layers:
  - `unit` and `cross-cutting` are parallel, with `workerPeakMb` 2600.
  - `integration` and `fuzz` are serialized, with `fileRetentionMb` set to `PER_FILE_RETENTION_MB`.
  - `contract` is serialized, with `fileRetentionMb` 120. The comment says 86 MB was measured on core and a 68-file fork reported about 115 at its crash.
  - `unit`, `integration`, `contract` and `fuzz` match both a top-level `tests/<layer>` folder and `src/modules/.*/tests/<layer>`. `cross-cutting` matches only `tests/cross-cutting`.
- **`LIGHT_SUITES`** (not exported) is `['unit', 'cross-cutting']`. These are the layers `complete:light:gates` runs in full on every commit.
- **`isOutsideLightGate(path)`** returns true for a repo-relative path ending in `.test.ts` under a `tests/` folder that no light layer's pattern matches. The pre-commit hook runs such a file by itself when the commit adds or changes it.

## Relationships
- Imports `PER_FILE_RETENTION_MB` from `machine-budget.ts` for the default retention of the `integration` and `fuzz` layers.
- `run-suite.ts` and `run-staged-tests.ts` read the layer table from here. `run-suite.ts` runs on import, which is why the table lives in this file. `run-staged-tests.ts` is the staged-tests step that the file's header names as a consumer.
- `tests/unit/scripts/testing/suites.test.ts` tests this file. `machine-budget.test.ts` is a neighbor through `machine-budget.ts`.

## Notes
- `serialized` describes the layer, not the machine. Those suites can't run side by side however much memory is free.
- `SUITES` is exported so a `package.json` script that needs several layers unsharded (the JSON report) can name them instead of copying their jest patterns.
- `isOutsideLightGate` builds a `RegExp` from each pattern string, so the patterns are regexes (for example `src/modules/.*/tests/unit`). They are not plain globs.
- Each light layer has to match the path for `isOutsideLightGate` to return false. A test file matching neither light layer is treated as outside the gate.
