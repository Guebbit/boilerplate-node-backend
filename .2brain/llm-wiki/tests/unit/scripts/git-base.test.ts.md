---
source: tests/unit/scripts/git-base.test.ts
source_sha256: c50bf11e46888eea067db6168e9c7fb4c038cc655344524e0ea7a05d26b086de
context_sha256: 5ea9110e36fff0b67b9b17289035370786d22ee6cc918ca30f943ab158b23412
generated_at: 2026-12-14T14:13:05.506635+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/git-base.test.ts

## Purpose
Unit tests for `mergeBase` and `gitEnvironment` from `scripts/git-base.ts`. `mergeBase` is the shared ref resolver that `check-asyncapi-breaking.ts` and `scripts/mutation/run-diff.ts` diff against. Its resolver is injected as a parameter, so no test touches real git.

## Key elements
- **`describe('mergeBase')`** covers four cases, using a `jest.fn` resolver:
  - A requested base that resolves is returned directly, after a single resolver call.
  - When the default `origin/main` does not resolve, it falls back to `origin/HEAD`. The resolver is called with `origin/main` first, then `origin/HEAD`.
  - When neither resolves, it returns `undefined` and logs a message containing the script name via `console.log`.
  - An explicit base such as `HEAD~3` that fails to resolve calls `process.exit(2)` and does not try `origin/HEAD`. The test mocks `process.exit` to throw, so execution stops as it would in reality.
- **`describe('gitEnvironment')`**:
  - The `SANDBOX` list holds the documented minimum of git variables that must not reach nested calls: `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_PREFIX`, the author and committer identity variables, and the injected `GIT_CONFIG_*` variables. The test checks that none of them appear in the result.
  - A second test checks that any other `GIT_*` variable, such as `GIT_EXEC_PATH`, is dropped and that unrelated variables such as `KEEP_ME` are kept.

## Relationships
- Imports `mergeBase` and `gitEnvironment` from `scripts/git-base.ts`, the code under test.
- Imports `setProcessEnvironment` from `@tests/environment` (the `tests/support/environment.ts` helper) to seed the process environment for the `gitEnvironment` tests.

## Notes
- The `console.log`, `console.error` and `process.exit` spies are restored manually with `mockRestore()` at the end of each test. If an assertion fails first, the restore is skipped.
- The `console.error` spy in the exit test only silences output. It is never asserted on.
