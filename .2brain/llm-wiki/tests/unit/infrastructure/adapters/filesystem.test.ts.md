---
source: tests/unit/infrastructure/adapters/filesystem.test.ts
generated_at: 2026-12-14T08:57:29.942479+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/filesystem.test.ts

## Purpose
Jest unit tests for the filesystem adapter at `@infrastructure/adapters/filesystem`. The central concern is `moveFile`. Uploads are staged in the system temp directory and committed into the public directory, which usually sit on different devices. `rename` fails across devices with `EXDEV`, so the copy-then-unlink fallback is the path that normally runs in production. The file also covers `toPosixPath`, `reapDirectory` and `pruneUnreferenced`.

## Key elements
- **`root` / `stage(name, contents?)`**: `root` is a per-test temp directory made with `mkdtemp`. `stage` writes a file into it and returns the path.
- **`beforeEach` / `afterEach`**: create `root`, then remove it afterwards. `afterEach` also calls `jest.dontMock('node:fs/promises')` and `jest.resetModules()` so mocks don't leak between tests.
- **`describe('moveFile')`**:
  - Moves the file with its contents intact and leaves nothing at the source.
  - Overwrites an existing destination.
  - Throws when the destination directory is missing.
  - Cross-device sub-suite: `rename` is mocked to reject with `EXDEV`, and the result must match the fast path (source gone, destination has the bytes).
  - A non-`EXDEV` error (`EACCES`) must still be rethrown rather than retried as a copy.
- **`describe('toPosixPath')`**: rewrites every backslash separator, leaves already-POSIX paths unchanged (idempotent), and leaves paths with no separators unchanged.
- **`describe('reapDirectory')`** (`reapDirectory(dir, cutoff, label)` returns `{ checked, reaped }`):
  - Deletes only files whose mtime is at or before the cutoff.
  - Leaves subdirectories alone.
  - Skips entries that vanish before `stat`, using a dangling symlink to simulate this.
  - Returns `{ checked: 0, reaped: 0 }` for a nonexistent directory.
- **`describe('pruneUnreferenced')`** (`pruneUnreferenced(dir, keepSet, minAgeMs?)` returns `{ checked, reaped }`):
  - Deletes only files whose names are not in `keep`.
  - Leaves subdirectories alone.
  - Returns zero for a nonexistent directory.
  - Spares unreferenced files younger than the minimum age.
  - When `stat` fails with `EACCES`, keeps the file and checks that a warning was logged with `{ file, error }`.
  - A further test, which the visible portion cuts off, covers a file that vanishes between the listing and the stat. It mocks `stat` to answer `ENOENT` and is titled as expecting silence.

## Relationships
- Imports the module under test, `@infrastructure/adapters/filesystem`, dynamically inside each test, so that mocks registered before the import take effect after the module registry is reset.
- Imports `@infrastructure/adapters/logger` in the unreadable-file test and spies on its `logger.warn`.

## Notes
- The cross-device case is forced with a mock because whether temp and repo share a filesystem depends on the host running the suite.
- `EACCES` is injected through a mocked `stat` instead of real permissions because the suite may run as root.
- A `doMock` persists across `resetModules`, so the explicit `dontMock` in `afterEach` is required.
- `moveFile` throwing on failure is part of its contract: a silent failure would leave the database recording a URL for missing bytes.
