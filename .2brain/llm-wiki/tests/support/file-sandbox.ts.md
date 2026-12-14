---
source: tests/support/file-sandbox.ts
source_sha256: 1527c90fc1e64949c36b172b8f791dc3b1f3e2aa182a0c3bf024dc0ce02cf451
context_sha256: 41eb7c79920837ac11737dbca998d05f210f1a860e18107e03f7ce61c6e50a29
generated_at: 2026-12-14T08:47:51.551566+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/file-sandbox.ts

## Purpose
Gives each jest test file its own sandbox directory for every setting under which the application writes files (public, quarantine, upload staging, account export store). Without it, those settings default to real application directories and tests would write onto the developer's machine. The module also detects files that tests failed to clean up.

## Key elements
- `FILE_SANDBOX_ROOT_VARIABLE` (`NODE_TEST_FILES_ROOT`): the variable through which `global-setup.ts` passes this jest instance's sandbox root to the workers.
- `SANDBOXED_VARIABLES` (private): maps `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH`, `NODE_UPLOAD_STAGING_PATH` and `NODE_ACCOUNT_EXPORT_STORE_PATH` to the subdirectories `public`, `quarantine`, `uploads` and `exports`.
- `SandboxLeftovers`: the shape `{ sandbox, files }` used to report one test file's leftovers.
- `sandboxDirectory(root, testPath)`: returns `<root>/<repo-relative test path with separators replaced by "__">`.
- `applyFileSandbox(testPath)`: calls `overrideEnvironment` to point all four settings at that test file's sandbox. It throws if `testPath` is missing or the root is unset.
- `emptyFileSandbox()`: recursively deletes the current test file's four sandbox directories. It refuses, by throwing, any setting that resolves outside the sandbox root.
- `leftoverFiles(root)`: lists the files (not directories) still under the root, grouped by sandbox and sorted by name. A missing root gives an empty result.
- `fileExists(target)`: `stat`-based check that resolves `true` or `false` and never rejects.
- `describeLeftovers(leftovers)`: builds the multi-line failure message naming each test file (`__` converted back to `/`) and its leftover files.

## Relationships
- `src/infrastructure/config/store.ts`: supplies `currentEnvironment` and `overrideEnvironment`, which this file uses to read the root and to set the sandbox paths.
- `tests/support/paths.ts`: supplies `REPO_ROOT`, used to compute the repo-relative sandbox name.
- `tests/support/global-setup.ts` and `global-teardown.ts`: setup creates the root and publishes it; teardown deletes it. The module documents this lifecycle and says teardown fails the run and names the test file when files are left behind. Both load this module outside `moduleNameMapper`.
- `tests/support/setup-file-sandbox.ts`: the per-test-file setup, which this module's `applyFileSandbox` is designed to be called from.
- `tests/unit/support/file-sandbox.test.ts`: unit tests for this module.
- Integration and contract tests (`image-acl`, `orphaned-images`, `upload-claim`, `upload-security`, `api.contract.test.ts`): suites whose code writes files. They are the consumers of `fileExists` and `emptyFileSandbox`.

## Notes
- Only relative imports are allowed, because `globalSetup` and `globalTeardown` load this file outside `moduleNameMapper`.
- The sandbox is applied as an override, not a `process.env` write, because the config store reads `process.env` only once.
- `applyFileSandbox` assigns the values rather than using `??=`, so a value from `.env` or the shell cannot redirect writes to a real directory.
- Rule: every test must remove the files it causes. Directories are ignored by `leftoverFiles`, since the code under test creates them on demand and teardown removes the whole root.
- A run killed before teardown leaves its root behind, and the next run sweeps it.
