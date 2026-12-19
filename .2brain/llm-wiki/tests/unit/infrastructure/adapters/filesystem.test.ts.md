---
source: tests/unit/infrastructure/adapters/filesystem.test.ts
source_sha256: ae4b453b80f621bc099ac2ecae722984448d0fa7ae8e53cc0f21b0da33cb518e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:46:04.486405+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/filesystem.test.ts

## Purpose
Jest unit tests for the filesystem adapter at `@infrastructure/adapters/filesystem`. The suite focuses on `moveFile`. Uploads are staged in the system temp directory and committed to the public directory. These are often on different devices, so `rename` fails with `EXDEV`. This means the copy-then-unlink fallback is the path that normally runs on a typical Linux deployment, not an edge case. The file also covers the adapter's path and cleanup helpers.

## Key elements
- **Test setup**
  - `root` is a fresh `mkdtemp` directory created in `beforeEach` and removed in `afterEach`.
  - `stage(name, contents?)` writes a file under `root` and returns its path.
  - `afterEach` also calls `jest.dontMock('node:fs/promises')` and `jest.resetModules()`. This clears any `doMock` so later cases use the real filesystem.
  - Each test dynamically `import`s the adapter, so mocks set before the import take effect.
- **`moveFile`**
  - Moves a file with its contents intact and leaves nothing at the source.
  - Overwrites an existing destination.
  - Rejects when the destination directory does not exist. The contract is to throw, never to fail silently.
  - Under "different filesystems", `rename` is mocked to reject with `EXDEV`. The test expects the copy-then-unlink fallback to give the same outcome as the fast path.
  - A non-`EXDEV` error such as `EACCES` must still be thrown, not retried as a copy.
- **`toPosixPath`**
  - Rewrites every backslash separator, not just the first.
  - Leaves already-POSIX paths and paths with no separators unchanged. It is expected to be idempotent.
- **`reapDirectory(dir, cutoff, label)`**
  - Deletes files whose mtime is at or before the cutoff.
  - Returns `{ checked, reaped }`, where `checked` counts every entry.
  - Leaves subdirectories alone.
  - Skips entries that vanish between listing and `stat`. The test uses a dangling symlink to simulate this.
  - Returns zeros for a missing directory.
- **`pruneUnreferenced(dir, keep, minAgeMs?)`**
  - Deletes files whose names are not in the `keep` set.
  - Returns the same `{ checked, reaped }` shape.
  - Leaves subdirectories alone and returns zeros for a missing directory.
  - With a minimum age, spares unreferenced files younger than that age for the next sweep.
  - If `stat` fails with `EACCES`, the file is kept and a warning is logged. The warning carries `{ file, error }`.
  - A file that vanishes between listing and `stat` (`ENOENT`) is expected to produce no warning. This case is cut off in the visible content.

## Relationships
- Tests `@infrastructure/adapters/filesystem`, which provides `moveFile`, `toPosixPath`, `reapDirectory` and `pruneUnreferenced`.
- No dependency-graph neighbors are listed.

## Notes
- Mocks are applied with `doMock` before a dynamic import. `afterEach` must reset them, otherwise they leak into later describes.
- The `EXDEV` case is forced with a mock because whether the host's temp directory and the repo share a device depends on the machine running the tests.
- The `EACCES` stat test uses a mock because a real permission failure is unreliable when the suite runs as root.
- The warning assertion is made by spying on `logger.warn` from `@infrastructure/adapters/logger`.
