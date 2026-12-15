---
source: scripts/testing/suites.ts
generated_at: 2026-12-14T10:17:18.741293+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/suites.ts

## Purpose
Defines the test layers that `npm run test:*` scripts select by name: which jest path patterns each layer owns and whether its files can run in parallel. It lives in its own file so both the layer runner and the staged-tests step can read one list. `run-suite.ts` runs on import, so it cannot be imported for its table.

## Key elements
- `Suite` (type): a union discriminated on `serialized`.
  - `serialized: true`: the layer's files run one at a time within a shard, because these suites share one in-memory mongod. It carries `patterns` only.
  - `serialized: false`: the layer may run parallel workers. It also carries `workerPeakMb`, the measured peak cost of one worker in MB.
- `SUITES` (const): `Record<string, Suite>` keyed by the npm-script layer name.
  - `unit` and `cross-cutting` are parallel, with `workerPeakMb: 905`.
  - `integration`, `contract` and `fuzz` are serialized.
  - Patterns are `tests/<layer>` plus `src/modules/.*/tests/<layer>` (`cross-cutting` has only `tests/cross-cutting`).
- `isOutsideLightGate(path)`: returns true for a repo-relative jest test file (a path ending in `.test.ts`) under a `tests/` folder that no light layer's patterns match.
- `LIGHT_SUITES` (private): `['unit', 'cross-cutting']`, the layers `complete:light:gates` runs in full on every commit.

## Relationships
- `run-suite.ts` reads `SUITES` as the layer runner. It cannot be the source of the table because it executes on import.
- `run-staged-tests.ts` uses this file's layer data, in particular `isOutsideLightGate`, to pick staged test files that the light gate does not already cover. Those files are run by themselves at commit time.
- `tests/unit/scripts/testing/suites.test.ts` is the unit test for this module.

## Notes
- `serialized` is a property of the layer, not the machine. It stays set regardless of how much memory is free.
- `SUITES` is exported so a `package.json` script that needs several layers unsharded (e.g. the JSON report) can name them instead of copying jest patterns.
- `isOutsideLightGate` builds a `RegExp` from each pattern string, so patterns are regexes, not globs (hence `.*` in the module patterns).
- Only test files whose names end in `.test.ts` under a `tests/` path segment count as outside the light gate.
