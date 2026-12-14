---
source: tests/unit/scripts/docs/repo-references.test.ts
source_sha256: 8c22d648753daa313ae7f589cd2b30434f8e3aab921c0854da77b293889475f9
context_sha256: 603bd9f54bc55b99bb75964910232fd016336b1d0142619e604e295ed4213c81
generated_at: 2026-12-14T09:25:57.265783+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/repo-references.test.ts

## Purpose
Unit tests for `scripts/docs/repo-references.ts`, the module that builds the tracked-file set which documentation reference checks resolve against. The tests cover three behaviours: stripping git hook environment variables, deciding what a citation may resolve to, and deciding which paths a clean checkout may legitimately lack.

## Key elements
- **`describe('gitEnvironment')`**
  - Sets `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` via `setProcessEnvironment`, then asserts all three are absent (`toBeUndefined`) in the returned environment. This simulates the pre-commit hook environment, where nested `git` calls would otherwise read the wrong repo.
  - Asserts other variables, such as `PATH`, pass through unchanged.
- **`describe('trackedTargets')`**
  - `beforeEach` creates a scratch repo with `mkdtemp` under the OS temp dir and runs `git init`. It writes two fixture files (a source file under `src/` and a mirror page for a different, missing source file under `.2brain/`), then runs `git add .`. No commit is made, because `ls-files` lists the index.
  - `afterEach` removes the scratch directory.
  - Asserts that a tracked source file resolves.
  - Asserts that a `.2brain` mirror page does not vouch for the missing source file it mirrors.
  - Asserts that a file deleted from the working tree but not yet staged no longer resolves.
- **`describe('allowed')`**
  - Accepts a path under an allowlisted prefix, and the prefix directory itself (`tmp/reports/...`, `tmp/reports`).
  - Accepts a directory on the way to an allowlisted prefix (a `docs/` subdirectory with a dotted name).
  - Accepts a generated file given only as a tail of its path (a bare `*.generated.ts` name).
  - Refuses a path that is neither allowlisted nor on the way to one (e.g. a missing `src/` file or a `docs/` subdirectory not on the allowlist).
- **`run`**: a promisified `execFile`, used for the git setup calls.

## Relationships
- **`scripts/docs/repo-references.ts`**: the module under test. The file imports `allowed`, `gitEnvironment`, `resolves` and `trackedTargets` from it. `trackedTargets(root).targets` is passed to `resolves`.
- **`tests/support/environment.ts`**: provides `setProcessEnvironment` (imported through the `@tests/environment` alias), used to inject the `GIT_*` variables.
- **`scripts/git-base.ts`**: not imported here, so the file has no direct interaction with it.

## Notes
- The first line, `// citation-fixture: …`, marks the `docs/…` strings in this file as checker inputs and not real citations. It exists so the reference checker doesn't flag them.
- The scratch repo's `git` calls pass `env: gitEnvironment()`. The tests therefore still work when run from inside a git hook.
- The `gitEnvironment` tests set `GIT_*` variables with `setProcessEnvironment`. The file does not show how they are restored. That is presumably the helper's or the test setup's job.
