---
source: tests/unit/scripts/git-base.test.ts
source_sha256: c50bf11e46888eea067db6168e9c7fb4c038cc655344524e0ea7a05d26b086de
context_sha256: 5ea9110e36fff0b67b9b17289035370786d22ee6cc918ca30f943ab158b23412
generated_at: 2026-12-14T09:27:43.456618+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/git-base.test.ts

## Purpose
Unit tests for `mergeBase` and `gitEnvironment` from `scripts/git-base.ts`. `mergeBase` is the shared ref resolver that `check-asyncapi-breaking.ts` and `scripts/mutation/run-diff.ts` diff against. Its resolver is injected as a function, so no test touches real git.

## Key elements
- **`describe('mergeBase')`**: uses a `jest.fn` resolver that maps ref to SHA or `undefined`. Four cases:
  - A requested base that resolves is returned directly, with exactly one resolver call.
  - When the default `origin/main` does not resolve, it falls back to `origin/HEAD` (checked in call order).
  - When neither resolves, it returns `undefined` and logs a message containing the script name (`console.log` is spied).
  - An explicit base such as `HEAD~3` that fails to resolve calls `process.exit(2)` and does not try `origin/HEAD`. The resolver is called once.
- **`describe('gitEnvironment')`**: uses a `SANDBOX` list of git variables that must never reach a nested git call: `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_COMMON_DIR`, `GIT_PREFIX`, author and committer identity variables, and `GIT_CONFIG_*` injection variables. Two cases:
  - Every `SANDBOX` variable is absent from the returned environment.
  - Any other `GIT_*` variable (e.g. `GIT_EXEC_PATH`) is also dropped, while unrelated variables (`KEEP_ME`) are kept.

## Relationships
- Imports `mergeBase` and `gitEnvironment` from `scripts/git-base.ts`, which is the code under test.
- Imports `setProcessEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to seed the process environment before calling `gitEnvironment()`.

## Notes
- The `process.exit` spy throws instead of returning. This stops `mergeBase` from continuing on to the `origin/HEAD` fallback, as the real exit would.
- The spies on `console.log`, `console.error` and `process.exit` are restored manually with `mockRestore()` at the end of each test. If an assertion fails first, the restore is skipped.
- The `SANDBOX` list is described as the "documented minimum". The second `gitEnvironment` test shows the filter is broader than that list, covering any `GIT_*` name.
