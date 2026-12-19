---
source: scripts/testing/suites.ts
source_sha256: f932a0b05e4ba846762c28fbd4d524ea0bd3b7e4c2ccc5a08f8bc79624be8cbc
context_sha256: b145221839c23235b6377009231d9e98462205c9bf21d709c615dfe4cfe8a4eb
generated_at: 2026-12-19T04:34:25.602894+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/suites.ts

## Purpose
Defines the test layers, keyed by the name that each `npm run test:*` script passes. For each layer it records which jest path patterns the layer owns and whether its files may run side by side. It is a separate file so the layer runner and the staged-tests step can read one list. `run-suite.ts` runs on import, so it can't be imported for its table.

## Key elements
- **`Suite`** (type): a union that is discriminated on `serialized`.
  - `serialized: true` has `patterns` only. These layers share one in-memory mongod, so one file runs at a time inside a shard.
  - `serialized: false` has `patterns` and `workerPeakMb`, the measured cold-cache peak memory of one parallel worker in MB.
- **`SUITES`** (const export, `Record<string, Suite>`): the layer table.
  - `unit` and `cross-cutting` are parallel, with `workerPeakMb` of 2600.
  - `integration`, `contract` and `fuzz` are serialized.
  - Patterns cover `tests/<layer>` and, for unit, integration, contract and fuzz, `src/modules/.*/tests/<layer>`.
- **`LIGHT_SUITES`** (private): `unit` and `cross-cutting`, the layers `complete:light:gates` runs in full on every commit.
- **`isOutsideLightGate(path)`** (export): returns true when a repo-relative path is a jest test file (a `*.test.ts` name) under a `tests/` folder and matches none of the light layers' patterns. The pre-commit hook runs such a file by itself when the commit adds or changes it.

## Relationships
- `run-suite.ts` and `run-staged-tests.ts` are the two readers of this table (per the module doc). `run-suite.ts` runs on import, which is why the table lives here.
- `tests/unit/scripts/testing/suites.test.ts` is the unit test for this module.

## Notes
- `serialized` is a property of the layer, not of the machine. It stays true however much memory is free.
- `workerPeakMb` exists only on non-serialized suites, so the type can't carry it for a layer that doesn't run parallel workers.
- `SUITES` is exported so that a script needing several layers unsharded can name them instead of copying their jest patterns.
- Patterns are jest path-pattern strings. `isOutsideLightGate` also compiles them with `new RegExp`, so they must stay valid regexes.
- `isOutsideLightGate` looks up `SUITES[name]` for each name in `LIGHT_SUITES`. Renaming the `unit` or `cross-cutting` key without updating `LIGHT_SUITES` would break it.
