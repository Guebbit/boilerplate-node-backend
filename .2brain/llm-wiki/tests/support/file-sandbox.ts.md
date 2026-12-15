---
source: tests/support/file-sandbox.ts
source_sha256: 1527c90fc1e64949c36b172b8f791dc3b1f3e2aa182a0c3bf024dc0ce02cf451
context_sha256: 49d5f33db167990b97b633228e1bb3e73da6615205603b231f7705c17f695efd
generated_at: 2026-12-14T13:26:38.479753+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/file-sandbox.ts

## Purpose
Redirects every file-writing application setting (public dir, quarantine, upload staging, account export store) into a per-test-file directory under a per-jest-instance sandbox root. Without it, those settings default to real application directories, so tests would write onto the developer's machine. It also provides the leftover-file check teardown uses to enforce that tests clean up after themselves.

## Key elements
- `FILE_SANDBOX_ROOT_VARIABLE` (`NODE_TEST_FILES_ROOT`): the variable `global-setup.ts` uses to pass the sandbox root to workers.
- `SANDBOXED_VARIABLES` (private): maps `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH`, `NODE_UPLOAD_STAGING_PATH` and `NODE_ACCOUNT_EXPORT_STORE_PATH` to the subdirectories `public`, `quarantine`, `uploads` and `exports`.
- `sandboxDirectory(root, testPath)`: returns `<root>/<repo-relative test path with separators replaced by "__">`. The name identifies the test file that owns it.
- `applyFileSandbox(testPath)`: overrides all four settings to point inside that test file's sandbox. It throws if `testPath` is missing or the root is unset. It assigns the values rather than using `??=`, so values from `.env` or the shell are replaced.
- `emptyFileSandbox()`: recursively deletes the four sandbox directories for the current test file. It throws if any setting is unset or resolves outside the sandbox root, so it can't delete a real directory.
- `leftoverFiles(root)`: returns `SandboxLeftovers[]` (`{ sandbox, files }`) for sandboxes that still hold files, sorted by sandbox name. Directories don't count. A missing root yields an empty result.
- `describeLeftovers(leftovers)`: builds the multi-line teardown failure message, with `__` converted back to `/` so it names each test file.
- `fileExists(target)`: `stat`-based check that resolves `false` on any rejection.
- `SandboxLeftovers`: the type of one test file's leftovers.

## Relationships
- `src/infrastructure/config/store.ts`: supplies `currentEnvironment()` for reading the root and settings, and `overrideEnvironment()` for applying the sandbox paths.
- `./paths` (`REPO_ROOT`): used to compute the repo-relative test path for the sandbox name.
- `global-setup.ts`: creates the root and publishes `NODE_TEST_FILES_ROOT`, which this module reads.
- `global-teardown.ts`: uses `leftoverFiles` and `describeLeftovers` to fail the run when files remain.
- Test files that write files or assert on their existence or cleanup (account and notes contract tests, `personal-data-export-isolation`, the fuzz tests, and the integration tests for export-note-translations, image-acl, orphaned-images, staff-reads, upload-claim and upload-security) rely on the sandbox. They use `fileExists` and `emptyFileSandbox` for those assertions and cleanup. The exact call sites are not visible in this file.

## Notes
- It uses relative imports only, because `globalSetup` and `globalTeardown` load it outside jest's `moduleNameMapper`.
- The sandbox is applied as an environment override, not a `process.env` write, because the config store reads `process.env` only once.
- The rule is that each test removes every file it causes. Teardown fails the run and names the offending test file if any remain.
- Per the module doc, a killed jest instance's root is swept by the next run.
