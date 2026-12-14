---
source: tests/unit/scripts/mutation/ci/slice-ignorer.test.ts
source_sha256: d765c37fa7f44db1a8ab8343123cb7c45609ae87665660718aac395f4d8b6de3
context_sha256: 7a772f559402de3198a8ddd3d600df675009deb091b9950a2374faa84e985b3e
generated_at: 2026-12-14T09:29:01.167087+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/slice-ignorer.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/slice-ignorer.ts`, the Stryker ignorer that narrows a mutation run to a line slice. The tests pin the two decisions that the file's header says a real Stryker run (2026-09-30) relied on to show that the whole-file result equals the merged slices: a node that "touches" the slice stays in, and no slice means the ignorer does nothing.

## Key elements
- **`node(start, end)`**: helper that builds a minimal location object (`{ start: { line }, end: { line } }`, 1-based).
- **`pluginWith(slice)`**: async helper that sets `MUTATION_SLICE` via `setProcessEnvironment`, loads a fresh copy of the module with `jest.isolateModulesAsync` (the module reads the variable once, at load), and returns `strykerPlugins[0].value.shouldIgnore`.
- **`describe('parseSlice')`**:
  - Unset or empty input gives `undefined`.
  - `'120-240'` gives `{ from: 120, to: 240 }`, and whitespace is tolerated (`' 7-7 '`).
  - `'abc'`, `'12'`, `'0-5'`, `'9-3'` and `'1-2-3'` throw an error matching `/MUTATION_SLICE/`, rather than silently mutating the whole file.
- **`describe('outsideSlice')`** with slice 10–20:
  - A node ending before the slice or starting after it is outside.
  - A node touching the slice by a single line stays in.
  - A node spanning the whole slice stays in.
  - A node with a `undefined` or `null` location is never ignored.
- **`describe('the ci-slice plugin')`**:
  - With `'10-20'`, a node at lines 30–40 yields `SLICE_IGNORE_REASON` and a node at 15–16 yields `undefined`.
  - With `MUTATION_SLICE` unset, nothing is ignored.

## Relationships
- **`scripts/mutation/ci/slice-ignorer.ts`**: the module under test. The tests import `parseSlice`, `outsideSlice`, `SLICE_IGNORE_REASON`, the `IgnorerPath` type, and `strykerPlugins` (the last via a dynamic import).
- **`tests/support/environment.ts`**: imported through the `@tests/environment` alias. It supplies `setProcessEnvironment`, which sets `MUTATION_SLICE` before each module load.
- **`tests/support/spec-walk.ts`**: no interaction is visible in this file.

## Notes
- The plugin tests need a fresh module load per case, because the slice is read only at import time. Setting the env var alone would have no effect on an already-loaded module.
- A comment says `SLICE_IGNORE_REASON` is the reason that `merge.ts` looks for. `merge.ts` is not shown here.
- `shouldIgnore` is assigned inside the `isolateModulesAsync` callback and returned with a non-null assertion.
