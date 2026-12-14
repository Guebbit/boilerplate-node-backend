---
source: tests/unit/support/file-sandbox.test.ts
generated_at: 2026-12-14T09:34:35.608930+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/file-sandbox.test.ts

## Purpose
Unit tests for the file sandbox helper in `tests/support/file-sandbox.ts`. The sandbox keeps a test run from writing onto the developer's machine, so the tests check both halves: writes are redirected into a per-test-file directory, and leftover files are detected and attributed to the test that left them. The tests use real temp directories rather than a mocked `fs`.

## Key elements
- `TEST_PATH`: a fake jest test path, a `.test.ts` file under `tests/integration/` built from `__dirname`, used as the input throughout. It does not need to exist on disk.
- `touch(file)`: test helper that creates the parent directory, then writes a one-byte file.
- `beforeEach` / `afterEach`: create a fresh temp root with `mkdtemp`, set `FILE_SANDBOX_ROOT_VARIABLE` to it via `setEnvironment`, and remove it afterwards.
- `sandboxDirectory` tests: the directory is named after the repo-relative test path with separators flattened to `__` (for example `tests/integration/x.test.ts` becomes `tests__integration__x.test.ts`).
- `applyFileSandbox` tests:
  - `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH` and `NODE_UPLOAD_STAGING_PATH` are pointed into the test file's own sandbox, under `public`, `quarantine` and `uploads` respectively.
  - It throws if the sandbox root variable is unset.
  - It throws ("no test path") if jest reports no test path.
- `emptyFileSandbox` tests:
  - It deletes files written in all three directories.
  - It rejects with "NODE_PUBLIC_PATH is outside" when a setting points outside the sandbox root, and deletes nothing there.
- `leftoverFiles` tests:
  - It returns `[]` for a missing root.
  - It ignores empty directories.
  - It groups nested files by sandbox, sorted by name, with paths relative to the sandbox.
- `describeLeftovers` test: the message lists each offending test file by its real path (separators restored from the flattened sandbox name), followed by its indented files.

## Relationships
- `tests/support/file-sandbox.ts`: the module under test. It supplies `FILE_SANDBOX_ROOT_VARIABLE`, `applyFileSandbox`, `describeLeftovers`, `emptyFileSandbox`, `leftoverFiles` and `sandboxDirectory`.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set the sandbox root variable and the `NODE_*` settings.
- `src/infrastructure/config/store.ts`: supplies `currentEnvironment()`, used to read back the redirected path settings after `applyFileSandbox` runs.

## Notes
- Tests rely on `emptyFileSandbox` and `applyFileSandbox` reading their configuration from the environment store, not from `process.env` directly, so each test's `setEnvironment` call takes effect.
- The "outside the sandbox root" test creates a second temp directory and removes it manually at the end of the test. If an assertion fails first, that directory is left behind.
