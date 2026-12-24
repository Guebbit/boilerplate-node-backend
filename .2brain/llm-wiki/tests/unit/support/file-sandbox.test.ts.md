---
source: tests/unit/support/file-sandbox.test.ts
generated_at: 2026-12-24T23:45:14.351049+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/file-sandbox.test.ts

## Purpose
Unit tests for the file sandbox helper in `tests/support/file-sandbox.ts`. The sandbox keeps a test run from writing to the developer's machine. The tests check both halves of that job: writes are redirected into a per-test-file directory, and files left behind are found and attributed to the test file that wrote them. They use real temp directories rather than a mocked `fs`, because the question is what ends up on disk.

## Key elements
- **`root` / `beforeEach` / `afterEach`**: each test creates a temp root with `mkdtemp` and sets it as `FILE_SANDBOX_ROOT_VARIABLE` via `setEnvironment`. The root is removed afterwards.
- **`touch(file)`**: test helper that creates the parent directory and then writes a file.
- **`TEST_PATH`**: a sample test path (an `uploads.test.ts` under an `integration` directory next to `unit`), used as the "current test file".
- **`sandboxDirectory`** tests: the directory name is the repo-relative test path with separators flattened (for `TEST_PATH`, `tests__integration__uploads.test.ts`).
- **`applyFileSandbox`** tests:
  - It points `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH` and `NODE_UPLOAD_STAGING_PATH` into the test file's sandbox, under `public`, `quarantine` and `uploads`.
  - It throws if no sandbox root is set.
  - It throws ("no test path") if jest reports no test path.
- **`emptyFileSandbox`** tests:
  - It deletes files written in all three directories.
  - It rejects with `NODE_PUBLIC_PATH is outside` if a setting points outside the sandbox root. In that case a file outside the root is left in place.
- **`leftoverFiles`** tests:
  - It returns `[]` for a missing root.
  - It ignores empty directories.
  - It groups files by sandbox, in name order, with paths relative to each sandbox.
- **`describeLeftovers`** test: the message lists each offending test file by its real path, followed by its indented files.

## Relationships
- Tests `tests/support/file-sandbox.ts`, imported as `@tests/file-sandbox`. It supplies `FILE_SANDBOX_ROOT_VARIABLE`, `applyFileSandbox`, `describeLeftovers`, `emptyFileSandbox`, `leftoverFiles` and `sandboxDirectory`.
- Uses `setEnvironment` from `tests/support/environment.ts` to set the sandbox root and the `NODE_PUBLIC_PATH` setting.
- Uses `currentEnvironment` from `src/infrastructure/config/store.ts` to read back the redirected path settings after `applyFileSandbox` runs.

## Notes
- The "outside the root" test creates a second temp directory and removes it at the end of the test body. If an assertion fails first, that directory is not cleaned up.
- `applyFileSandbox` and `emptyFileSandbox` are expected to fail loudly, not fall back to real directories.
