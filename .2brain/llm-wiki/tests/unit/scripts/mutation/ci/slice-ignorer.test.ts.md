---
source: tests/unit/scripts/mutation/ci/slice-ignorer.test.ts
source_sha256: d765c37fa7f44db1a8ab8343123cb7c45609ae87665660718aac395f4d8b6de3
context_sha256: 7a772f559402de3198a8ddd3d600df675009deb091b9950a2374faa84e985b3e
generated_at: 2026-12-14T14:14:27.148325+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/slice-ignorer.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/slice-ignorer.ts`, the Stryker ignorer that narrows a mutation run to a line slice. The tests pin two decisions behind a real Stryker run that showed whole-file results equal the merged slices (2026-09-30): a node that merely "touches" the slice stays in, and no slice means the plugin does nothing.

## Key elements
- `node(start, end)`: helper building a location object with 1-based start and end lines.
- `pluginWith(slice)`: sets `MUTATION_SLICE` via `setProcessEnvironment`, then loads a fresh copy of the module with `jest.isolateModulesAsync`. It returns `strykerPlugins[0].value.shouldIgnore`. A fresh copy is needed because the module reads the variable once, at load.
- `parseSlice` tests:
  - An unset or empty value gives `undefined`.
  - `'120-240'` and `' 7-7 '` parse to inclusive `{ from, to }`.
  - `'abc'`, `'12'`, `'0-5'`, `'9-3'` and `'1-2-3'` throw an error matching `/MUTATION_SLICE/`, rather than mutating the whole file.
- `outsideSlice` tests, using the slice 10–20:
  - A node ending before the slice or starting after it is outside.
  - A node touching the slice by one line stays in.
  - A node spanning the whole slice stays in.
  - A node with a `null` or `undefined` location is never ignored.
- "ci-slice plugin" tests:
  - With `MUTATION_SLICE='10-20'`, a node at lines 30–40 returns `SLICE_IGNORE_REASON`, and a node at 15–16 returns `undefined`.
  - With `MUTATION_SLICE` unset, nothing is ignored.

## Relationships
- `scripts/mutation/ci/slice-ignorer.ts`: the module under test. The tests import `parseSlice`, `outsideSlice`, `SLICE_IGNORE_REASON`, `strykerPlugins` and the `IgnorerPath` type.
- `tests/support/environment.ts`: supplies `setProcessEnvironment`, imported through the `@tests/environment` alias, to set `MUTATION_SLICE`.
- `tests/support/spec-walk.ts`: no direct use is visible in this file.

## Notes
- The test comment says `SLICE_IGNORE_REASON` is the reason `merge.ts` looks for.
- The "spans the whole slice" case is described as the edge node that both neighbouring slices test.
- `pluginWith` assigns `shouldIgnore` inside the isolate callback and returns it with a non-null assertion, relying on `isolateModulesAsync` having awaited the callback.
