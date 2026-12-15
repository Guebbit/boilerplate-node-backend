---
source: tests/unit/support/file-sandbox.test.ts
generated_at: 2026-12-14T14:19:40.603102+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/file-sandbox.test.ts

## Purpose
Unit tests for the file sandbox helper in `tests/support/file-sandbox.ts`. The sandbox keeps a test run from writing onto the developer's machine, so the tests assert both halves: writes are redirected into a per-test-file directory, and files left behind are found and attributed to the test file that wrote them. They use real temp directories rather than a mocked `fs`.

## Key elements
- `TEST_PATH`: a fake test file path inside the repo (an `uploads.test.ts` under an `integration` directory), used as jest would report it.
- `touch(file)`: helper that creates the parent directory and writes a one-byte file.
- `beforeEach` / `afterEach`: create a fresh temp root with `mkdtemp`, set `FILE_SANDBOX_ROOT_VARIABLE` to it via `setEnvironment`, and remove it afterwards.
- `sandboxDirectory` tests: the directory is named after the repo-relative test path with separators flattened (joined with `__`).
- `applyFileSandbox` tests:
  - `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH` and `NODE_UPLOAD_STAGING_PATH` are pointed into the test file's own sandbox (`public`, `quarantine`, `uploads` subdirectories).
  - It throws if the sandbox root variable is unset, or if jest reports no test path.
- `emptyFileSandbox` tests:
  - It deletes files written in all three directories.
  - It rejects with `NODE_PUBLIC_PATH is outside` when a setting points outside the sandbox root, and deletes nothing there.
- `leftoverFiles` tests:
  - It returns `[]` for a missing root.
  - It ignores empty directories.
  - It groups nested files by sandbox, sorted by name, with paths relative to the sandbox.
- `describeLeftovers` test: the message names each offending test file by its original slash-separated path, followed by its indented files.

## Relationships
- `tests/support/file-sandbox.ts`: the module under test. The tests import `FILE_SANDBOX_ROOT_VARIABLE`, `applyFileSandbox`, `describeLeftovers`, `emptyFileSandbox`, `leftoverFiles` and `sandboxDirectory` from it.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set or unset the sandbox root variable and `NODE_PUBLIC_PATH`.
- `src/infrastructure/config/store.ts`: supplies `currentEnvironment`, read to check which paths `applyFileSandbox` set.

## Notes
- The sandbox refuses to proceed without a root, and refuses to delete anything outside it, instead of falling back to real directories.
- Only files count as leftovers. Empty directories are ignored.
- The out-of-root test creates its own temp directory and removes it at the end of the test.
