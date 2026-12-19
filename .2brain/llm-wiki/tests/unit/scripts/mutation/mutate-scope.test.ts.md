---
source: tests/unit/scripts/mutation/mutate-scope.test.ts
source_sha256: 2fa5943924b2aa19dd18e75740f9aea1b2b3f114fff5464dc21dd758a68356a9
context_sha256: a63ccaa96fad492a67dd37a0f6912ac9e2f8b35ddf9fa469a194b78d2a0647fa
generated_at: 2026-12-19T04:49:48.336049+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/mutate-scope.test.ts

## Purpose
Unit tests for `scripts/mutation/mutate-scope.ts`. They cover two pure input/output functions: whether a path falls inside Stryker's `mutate` scope, and the intersection of a diff with that scope. The CLI wrapper hands that intersection to `--mutate`. The wrapper stays thin and untested, as with `local-policy.test.ts` next door.

## Key elements
- `PATTERNS`: a small stand-in for `stryker.json`'s `mutate` array. It has include globs for `src/infrastructure/**/*.ts`, `src/kernel/**/*.ts` and `src/modules/*/**/*.ts`. It has exclusions for `!src/modules/*/index.ts` and `!src/modules/*/tests/**`.
- `describe('isMutable')` checks that:
  - a module file matched by the include globs is accepted;
  - infrastructure and kernel files are accepted;
  - a module barrel (`index.ts`) is excluded even though the include globs match it;
  - a module `tests/` file is excluded;
  - files no include glob covers (`src/types/...`, `src/app.ts`) are rejected.
- `describe('changedMutable')` checks that:
  - the result keeps only files named by both the changed list and the mutable list. The test expects a single module service file, using fixture paths under `src/modules/`.
  - it returns `[]` when the two lists share no file.

## Relationships
- Imports `isMutable` and `changedMutable` from `scripts/mutation/mutate-scope.ts`, the only module under test.

## Notes
- The `changedMutable` test comment says a changed file can be absent from the mutable list for two reasons that must stay apart. It may have been deleted since the diff, so `mutableFiles()` never walked it. Or Stryker's own globs may exclude it. The test's module `index.ts` fixture stands in for these cases.
- `changedMutable` takes the already-resolved mutable file list, not patterns.
