---
source: tests/unit/scripts/mutation/mutate-scope.test.ts
source_sha256: 2fa5943924b2aa19dd18e75740f9aea1b2b3f114fff5464dc21dd758a68356a9
context_sha256: a63ccaa96fad492a67dd37a0f6912ac9e2f8b35ddf9fa469a194b78d2a0647fa
generated_at: 2026-12-14T14:15:05.844899+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/mutate-scope.test.ts

## Purpose
Unit tests for `scripts/mutation/mutate-scope.ts`, which decides whether a path falls inside Stryker's `mutate` scope and computes the intersection of a git diff with that scope (the file list `run-diff.ts`'s CLI wrapper passes to `--mutate`). The functions are pure input/output, so the CLI wrapper itself stays thin and untested. This follows the same style as the neighboring `local-policy.test.ts`.

## Key elements
- `PATTERNS` — a small stand-in for `stryker.json`'s `mutate` array. It includes `src/infrastructure/**/*.ts`, `src/kernel/**/*.ts` and `src/modules/*/**/*.ts`. It excludes `!src/modules/*/index.ts` and `!src/modules/*/tests/**`.
- `describe('isMutable')` — checks the following:
  - Module, infrastructure and kernel files are accepted.
  - A module barrel (`index.ts`) is excluded even though the include globs match it.
  - A module `tests/` file is excluded.
  - Files that no include glob covers, such as `src/types/...` and `src/app.ts`, are rejected.
- `describe('changedMutable')` — checks the following:
  - Only files named by both the changed list and the mutable list are kept.
  - Files that are in the diff but not in scope are dropped. Examples are the module barrel and `docs/modules/notes.md`.
  - The result is `[]` when the two lists share no file.

## Relationships
- Imports `isMutable(path, patterns)` and `changedMutable(changed, mutable)` from `scripts/mutation/mutate-scope.ts`, and tests them directly.

## Notes
- A comment in the `changedMutable` test notes that a diff file can be out of scope for two reasons that "must stay apart": it was deleted since (so `mutableFiles()` never walked it), or Stryker's own globs exclude it. The test data uses the excluded barrel to represent this.
- `changedMutable` takes the already-enumerated mutable files as its second argument, not glob patterns.
- The patterns are inlined in the test rather than read from a real config.
