---
source: tests/unit/support/file-sandbox.test.ts
generated_at: 2026-12-19T06:39:44.303453+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/file-sandbox.test.ts

## Purpose
Unit tests for the test-support module `tests/support/file-sandbox.ts`, which keeps test runs from writing to the developer's machine. The tests check both halves of its job: that file-writing settings are redirected into a per-test-file sandbox, and that files left behind are found and attributed to the test file that wrote them. They use real directories under an OS temp root rather than a mocked `fs`, because what matters is what ends up on disk.

## Key elements
- **`TEST_PATH`**: a test path inside the repo, used as the input jest would normally report.
- **`touch(file)`**: helper that creates the parent directory and writes a one-byte file.
- **`beforeEach` / `afterEach`**: create a fresh temp root with `mkdtemp`, set `FILE_SANDBOX_ROOT_VARIABLE` to it through `setEnvironment`, and remove it afterwards.
- **`sandboxDirectory` tests**: the directory is named after the repo-relative test path with separators flattened (`/` becomes `__`).
- **`applyFileSandbox` tests**:
  - It points `NODE_PUBLIC_PATH`, `NODE_QUARANTINE_PATH` and `NODE_UPLOAD_STAGING_PATH` into the test file's sandbox, under `public`, `quarantine` and `uploads`.
  - It throws when no sandbox root is set. The error names the root variable.
  - It throws when jest gives no test path (`'no test path'`).
- **`emptyFileSandbox` tests**:
  - It deletes files written in all three directories.
  - It rejects a setting that points outside the sandbox root (`NODE_PUBLIC_PATH is outside`) and deletes nothing there.
- **`leftoverFiles` tests**:
  - It returns `[]` for a missing root.
  - It ignores empty directories.
  - It groups nested files by sandbox, sorted by name, with paths relative to the sandbox.
- **`describeLeftovers` test**: the message names each offending test file by its real path, then lists its files indented beneath it.

## Relationships
- **`tests/support/file-sandbox.ts`** (imported as `@tests/file-sandbox`): the module under test. It provides `FILE_SANDBOX_ROOT_VARIABLE`, `applyFileSandbox`, `describeLeftovers`, `emptyFileSandbox`, `leftoverFiles` and `sandboxDirectory`.
- **`tests/support/environment.ts`** (imported as `@tests/environment`): `setEnvironment` sets the sandbox root and the `NODE_*` path settings.
- **`src/infrastructure/config/store.ts`**: `currentEnvironment()` is read to check the redirected paths, and to find the files to create in the cleanup tests.

## Notes
- Each test makes its own temp root, and the outside-root test makes a second temp directory and removes it itself.
- The tests rely on the environment store, not on `process.env` directly. Settings are changed only through `setEnvironment`.
