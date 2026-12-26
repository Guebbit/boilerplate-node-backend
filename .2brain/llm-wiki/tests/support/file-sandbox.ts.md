---
source: tests/support/file-sandbox.ts
source_sha256: 1527c90fc1e64949c36b172b8f791dc3b1f3e2aa182a0c3bf024dc0ce02cf451
context_sha256: 4585d8212702d15a4dfcea87ae3c3310b05cda63e41447ffd289715b87f19f5e
generated_at: 2026-12-25T00:52:22.059181+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/file-sandbox.ts

## Purpose
Gives each test file its own sandbox directory for every file-writing application setting. Those settings default to real application directories, so an unprotected test would write onto the developer's machine. The sandbox root is created by `global-setup.ts` and deleted at teardown. A test must remove every file it causes. Teardown fails the run and names the offending test file if any file is left behind.

## Key elements
- `FILE_SANDBOX_ROOT_VARIABLE` (`'NODE_TEST_FILES_ROOT'`): the variable `global-setup.ts` uses to pass this jest instance's sandbox root to the workers.
- `SANDBOXED_VARIABLES` (internal): maps `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH`, `NODE_UPLOAD_STAGING_PATH` and `NODE_ACCOUNT_EXPORT_STORE_PATH` to the subdirectories `public`, `quarantine`, `uploads` and `exports`.
- `sandboxDirectory(root, testPath)`: returns `root/<repo-relative test path with separators joined by '__'>`, so a leftover's directory name identifies its owner.
- `applyFileSandbox(testPath)`: overrides each sandboxed setting to point at that test file's sandbox. It throws if `testPath` is missing or the root is unset.
- `emptyFileSandbox()`: recursively deletes the current test file's sandboxed directories. It refuses, with an error, any setting that is unset or resolves outside the sandbox root.
- `leftoverFiles(root)`: scans every per-test sandbox under the root and returns `SandboxLeftovers[]` (`{ sandbox, files }`) for those that still hold files, sorted by name. Directories don't count, and a missing root yields no leftovers.
- `describeLeftovers(leftovers)`: builds teardown's multi-line failure message, turning `__` back into `/` in the test file names.
- `fileExists(target)`: `stat`-based existence check that resolves `false` on any rejection.
- `SandboxLeftovers`: the type returned by `leftoverFiles`.

## Relationships
- `src/infrastructure/config/store.ts`: provides `currentEnvironment` and `overrideEnvironment`. The sandbox is applied as an override because the store reads `process.env` only once. `sandboxRoot()` also reads the root from this store.
- `tests/support/global-setup.ts`: creates the root and publishes it under `NODE_TEST_FILES_ROOT`.
- Test suites that write files for real, such as the upload, image, orphaned-image, export and personal-token tests, along with the account/notes contract tests and the fuzz tests, are the consumers. Those that assert on written or cleaned-up files can use `fileExists`, and those that write files use `emptyFileSandbox`.

## Notes
- It uses relative imports only, because `globalSetup` and `globalTeardown` load it outside `moduleNameMapper`.
- `applyFileSandbox` assigns the values rather than using `??=`. A value from `.env` or the shell names a real directory, which tests must not write into.
- It throws instead of falling back to the real directories when `globalSetup` didn't run.
- The per-file value only takes effect because the code under test reads these settings at call time.
