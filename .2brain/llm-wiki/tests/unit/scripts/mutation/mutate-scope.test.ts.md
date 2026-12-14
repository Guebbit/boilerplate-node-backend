---
source: tests/unit/scripts/mutation/mutate-scope.test.ts
generated_at: 2026-12-14T09:29:43.653223+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/mutate-scope.test.ts

## Purpose
Unit tests for `scripts/mutation/mutate-scope.ts`, which decides whether a path falls inside Stryker's `mutate` scope and computes the intersection of a git diff with that scope (the files `run-diff.ts`'s CLI wrapper passes to `--mutate`). The tests cover pure input/output logic only, so the CLI wrapper itself stays thin and untested. This follows the same approach as the neighboring `local-policy.test.ts`.

## Key elements
- `PATTERNS`: a small stand-in for `stryker.json`'s `mutate` array. It includes `src/infrastructure/**/*.ts`, `src/kernel/**/*.ts` and `src/modules/*/**/*.ts`, and excludes `!src/modules/*/index.ts` and `!src/modules/*/tests/**`.
- `describe('isMutable')`:
  - Accepts module, infrastructure and kernel files covered by the include globs.
  - Rejects module barrels (`index.ts`) and module test files, even though the include globs match them.
  - Rejects files no include glob covers, such as `src/types/...` and `src/app.ts`.
- `describe('changedMutable')`:
  - Keeps only files present in both the changed list and the mutable list.
  - Returns `[]` when the two lists share no file.

## Relationships
- Imports `isMutable` and `changedMutable` from `scripts/mutation/mutate-scope.ts`, the only module under test.
- `isMutable(path, patterns)` takes the path first and the patterns second.
- `changedMutable(changed, mutable)` takes the diff's file list first and the in-scope file list second.

## Notes
- In the `changedMutable` test, a module barrel (`src/modules/orders/index.ts` in the fixture) is in the diff but not in the mutable list. The comment says this can happen for two reasons that must stay distinct: the file was deleted since (so `mutableFiles()` never walked it), or Stryker's own globs exclude it. The test does not distinguish between them.
- `PATTERNS` is deliberately small so the expected results can be checked by hand. It is not read from the real `stryker.json`.
- The paths used in the tests (for example `src/modules/orders/...`) are illustrative fixture strings, not necessarily files that exist in the repository.
