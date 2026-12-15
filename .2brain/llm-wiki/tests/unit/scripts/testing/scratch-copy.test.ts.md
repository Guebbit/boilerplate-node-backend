---
source: tests/unit/scripts/testing/scratch-copy.test.ts
source_sha256: 80bec1dfe9542e00de046e15ab37d343fd7ee22fcfe800230682b8a91096a63c
context_sha256: 78ec98b0d61f2906b4495731f4731e2f7183af2f9babd05b2a07f8c3799a35a6
generated_at: 2026-12-14T14:18:20.855150+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/scratch-copy.test.ts

## Purpose
Unit test for `runIn` from `scripts/testing/scratch-copy.ts`. `runIn` is how the `measure:*` scripts run `git` in a scratch folder. Under a git hook, the outer `GIT_*` variables point at the real repository, so the child process must not inherit them. This test guards that behavior.

## Key elements
- `describe('runIn')` with one test: it hides the outer `GIT_*` variables from the command it runs and keeps the rest.
  - Sets `GIT_INDEX_FILE=/real/index` and `KEEP_ME=1` via `setProcessEnvironment`.
  - Runs `runIn(os.tmpdir(), process.execPath, ['-e', ...])`. The child Node script exits 0 only if `GIT_INDEX_FILE` is undefined and `KEEP_ME === '1'`.
  - Asserts `runIn` returns `true`, so a zero exit appears to map to `true`.

## Relationships
- Imports `runIn` from `scripts/testing/scratch-copy.ts` (the code under test) by relative path.
- Imports `setProcessEnvironment` from `@tests/environment`, which maps to `tests/support/environment.ts`. The test uses it to set up the process environment.

## Notes
- The test uses a real child process (the current Node executable) rather than mocking, so it checks the environment the child actually receives.
- It runs in `os.tmpdir()` as the working directory.
