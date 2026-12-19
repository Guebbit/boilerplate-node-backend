---
source: tests/unit/support/file-sandbox.test.ts
generated_at: 2026-12-19T04:51:32.105186+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/file-sandbox.test.ts

## Purpose
Unit tests for the test-support module `tests/support/file-sandbox.ts`. The sandbox keeps a test run from writing files onto the developer's machine. The tests check both halves: writes are redirected into a per-test-file sandbox, and any file left behind is found and attributed to the test file that wrote it. They use real temp directories rather than a mocked `fs`, because the question being tested is what ends up on disk.

## Key elements
- **`TEST_PATH`**: a fake jest test path (an `integration/uploads.test.ts` file inside the repository's `tests` directory) used as the test file being sandboxed.
- **`touch(file)`**: helper that creates the parent directory, then writes a one-byte file.
- **`beforeEach` / `afterEach`**: create a fresh `mkdtemp` root under the OS temp dir and expose it through `FILE_SANDBOX_ROOT_VARIABLE` using `setEnvironment`. They remove the root afterwards.
- **`sandboxDirectory`**: the directory name is the repo-relative test path with path separators flattened into the directory name.
- **`applyFileSandbox`**:
  - Rewrites `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH` and `NODE_UPLOAD_STAGING_PATH` to `public`, `quarantine` and `uploads` inside the test file's sandbox directory.
  - Throws if the sandbox root variable is unset, instead of falling back to real directories.
  - Throws (`no test path`) if jest reports no test path.
- **`emptyFileSandbox`**:
  - Deletes the files written in all three directories.
  - Rejects with `NODE_PUBLIC_PATH is outside…` when a setting points outside the sandbox root, and deletes nothing in that case.
- **`leftoverFiles(root)`**:
  - Returns `[]` for a missing root.
  - Ignores empty directories, so only files count.
  - Returns `{ sandbox, files }` entries sorted by name, with file paths relative to the sandbox.
- **`describeLeftovers`**: formats leftovers into a message that lists each offending test file by its real path, then its files.

## Relationships
- Tests `tests/support/file-sandbox.ts`, imported as `@tests/file-sandbox`. This covers `applyFileSandbox`, `emptyFileSandbox`, `sandboxDirectory`, `leftoverFiles`, `describeLeftovers` and `FILE_SANDBOX_ROOT_VARIABLE`.
- Uses `setEnvironment` from `tests/support/environment.ts` (`@tests/environment`) to set the sandbox root and the `NODE_PUBLIC_PATH` setting.
- Reads `currentEnvironment()` from `src/infrastructure/config/store.ts` to check that the path settings were rewritten.

## Notes
- The tests that put a setting outside the sandbox root create an extra temp directory and remove it inline at the end of the test. If the assertions fail first, that directory is not cleaned up.
- Test names state the behavior: refusing to run without a root or test path, and refusing to delete outside the root.
