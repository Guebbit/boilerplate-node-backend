---
source: scripts/testing/suites.ts
generated_at: 2026-12-14T07:27:42.786574+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/suites.ts

## Purpose
Defines the test layers that `npm run test:*` scripts select by name. For each layer it records which jest path patterns it owns and whether its files may run in parallel. It lives in its own file so the layer runner and the staged-tests step can read one shared table. `run-suite.ts` runs on import, so it can't be imported for this data.

## Key elements
- **`Suite`** (type): a discriminated union on `serialized`.
  - `serialized: true`: the layer has `patterns` only. Its files run one at a time within a shard because the suites share one in-memory mongod.
  - `serialized: false`: the layer also carries `workerPeakMb`, the measured peak memory of one parallel worker in MB.
- **`SUITES`** (exported `Record<string, Suite>`): the layer table, keyed by the name the npm script passes.
  - `unit` and `cross-cutting` are parallel, with `workerPeakMb` of 905 each.
  - `integration`, `contract` and `fuzz` are serialized.
  - Each layer's patterns cover a top-level `tests/<layer>` folder and, except for `cross-cutting`, `src/modules/.*/tests/<layer>`.
- **`LIGHT_SUITES`** (private): `unit` and `cross-cutting`, the layers `complete:light:gates` runs in full on every commit.
- **`isOutsideLightGate(path)`** (exported): returns true when a repo-relative path is a test file (a `.test.ts` suffix) under a `tests/` folder and matches none of the light layers' patterns. Each pattern is tested as a `RegExp`.

## Relationships
- `run-suite.ts` reads `SUITES` to pick jest patterns, serialization and worker count for a layer. It is the module that runs on import.
- `run-staged-tests.ts` is the staged-tests step. It consumes this file's table, and `isOutsideLightGate` is the matching predicate for deciding which staged files need their own run.
- `tests/unit/scripts/testing/suites.test.ts` is the unit test for this module.

## Notes
- `serialized` is a property of the layer, not the machine. It stays true regardless of how much memory is free.
- `SUITES` is exported so a `package.json` script that needs several layers unsharded (for example the JSON report) can name them instead of copying their jest patterns.
- Patterns are plain strings, handed to jest as-is and also compiled with `new RegExp` in `isOutsideLightGate`. They are therefore regex-style, such as `src/modules/.*/tests/unit`.
- `isOutsideLightGate` matches `tests/` anywhere in the path, either at the start or after a `/`.
