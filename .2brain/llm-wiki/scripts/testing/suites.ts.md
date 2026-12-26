---
source: scripts/testing/suites.ts
source_sha256: d1172269c587338c962585def5d909e4a0a7bd9e806afacd7dc4267f3abf4f32
context_sha256: 92e4dd8fd6ffc4ba0884556c116b9230a79357b493813957d5711c022288379a
generated_at: 2026-12-24T23:23:33.667096+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/suites.ts

## Purpose
Defines the test layers that `npm run test:*` scripts name: which jest path patterns each layer owns and whether its files may run side by side. It is a separate file so the layer runner and the staged-tests step can share one list. `run-suite.ts` executes on import, so it can't be imported just for its table.

## Key elements
- **`Suite`** (type): a discriminated union on `serialized`.
  - `serialized: true` layers carry `fileRetentionMb`, the RSS budgeted for what one file leaves behind in the in-band process. They run one file at a time per shard because they share one in-memory mongod.
  - `serialized: false` layers carry `workerPeakMb`, the measured cold-cache peak of one parallel worker (ts-jest compiling, about 1.5–2.6 GB).
  - Both variants carry `patterns`, the jest path patterns in the form each npm script passes them.
- **`SUITES`** (exported `Record<string, Suite>`): the known layers.
  - `unit` and `cross-cutting` are parallel, with `workerPeakMb` 2600.
  - `integration`, `contract` and `fuzz` are serialized.
  - `integration` and `fuzz` use `PER_FILE_RETENTION_MB`. `contract` uses 120, rounded up from 86 MB measured on core and about 115 MB reported at a 68-file fork's crash.
  - Each layer also matches the module-local folder, such as `src/modules/.*/tests/<layer>`.
- **`LIGHT_SUITES`** (private): `unit` and `cross-cutting`, the layers `complete:light:gates` runs in full on every commit.
- **`isOutsideLightGate(path)`**: returns true for a repo-relative path that ends in `.test.ts`, sits under a `tests/` folder, and matches no light-layer pattern. The pre-commit hook runs such a file by itself when the commit adds or changes it.

## Relationships
- **`machine-budget.ts`**: supplies `PER_FILE_RETENTION_MB`, used as the retention figure for `integration` and `fuzz`.
- **`run-suite.ts`**: the layer runner that reads `SUITES`. It runs on import, which is why the table lives here.
- **`run-staged-tests.ts`**: the staged-tests step that shares this list. `isOutsideLightGate` decides which staged test files it runs.
- **`tests/unit/scripts/testing/suites.test.ts`** and **`machine-budget.test.ts`**: unit tests for this file and for the budget module it imports.

## Notes
- `serialized` describes the layer, not the machine. Those suites can't run side by side however much memory is free.
- `SUITES` is exported so a `package.json` script that needs several layers unsharded (the JSON report) can name them instead of copying jest patterns.
- `isOutsideLightGate` builds `RegExp`s from the pattern strings, so the patterns are regexes (for example `.*`) and not literal paths.
- See `docs/build/fork-tiers.md#start-here-—-the-two-mechanisms` for the underlying memory-budget mechanisms.
