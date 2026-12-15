---
source: tests/unit/infrastructure/adapters/filesystem.test.ts
source_sha256: ae4b453b80f621bc099ac2ecae722984448d0fa7ae8e53cc0f21b0da33cb518e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T13:39:17.683233+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/filesystem.test.ts

## Purpose
Unit tests for the filesystem adapter at `@infrastructure/adapters/filesystem`. The main focus is `moveFile`. Uploads are staged in the system temp directory, which is often a tmpfs, and then committed into the public directory on a different device. `rename` fails across devices with `EXDEV`, so the copy-then-unlink fallback is the path that normally runs on a Linux deployment. The file also covers the path and cleanup helpers.

## Key elements
- **Test setup**
  - `root` is a fresh `mkdtemp` directory created in `beforeEach` and removed in `afterEach`.
  - `stage(name, contents)` writes a file under `root` and returns its path.
  - `afterEach` also calls `jest.dontMock('node:fs/promises')` and `jest.resetModules()`, so a `doMock` in one test does not leak into later tests.
  - Each test imports the module under test dynamically, so mocks apply to a fresh module instance.
- **`moveFile`**
  - Moves a file with its contents intact and leaves nothing at the source.
  - Overwrites an existing destination.
  - Rejects when the destination directory does not exist. The test comment says a silent failure would let the database record a url for bytes that are not there.
  - Inside the "different filesystems" block, `rename` is mocked to reject with `EXDEV`. The test expects the same outcome as the fast path: source gone and destination contents correct.
  - In the same block, a rejected `EACCES` must still throw and must not fall back to a copy.
- **`toPosixPath`**
  - Rewrites every backslash separator, not just the first.
  - Leaves paths that are already posix, or that have no separators, unchanged. The comment calls this idempotence.
- **`reapDirectory(dir, cutoff, label)`**
  - Deletes only files whose mtime is at or before the cutoff.
  - Returns `{ checked, reaped }`.
  - Leaves subdirectories alone, though they are still counted as checked.
  - Skips entries that are gone by the time they are checked. A dangling symlink simulates this.
  - Returns `{ checked: 0, reaped: 0 }` for a missing directory instead of throwing.
- **`pruneUnreferenced(dir, keep, minAge?)`**
  - Deletes files whose names are not in the `keep` set.
  - Leaves subdirectories alone.
  - Returns zero counts for a missing directory.
  - With the optional minimum-age argument, spares unreferenced files younger than that age for the next sweep. The test uses a 1 hour minimum with files that are fresh and 2 hours old.
  - Keeps a file whose `stat` fails with `EACCES` and expects a warning with `{ file, error }` to be logged.
  - A further test, cut off in the visible content, is titled "stays silent about a file that vanished between the listing and the stat". It forces `stat` to answer `ENOENT`.

## Relationships
No dependency-graph neighbors. The file imports only Node built-ins and loads the module under test dynamically:
- `@infrastructure/adapters/filesystem`, the module under test.

## Notes
- Cross-device behaviour is forced with a mock instead of relying on the host's mount layout. Without the mock, the result would depend on whether the machine running the suite has temp and repo on the same filesystem.
- The `EACCES` `stat` test deliberately uses a mocked permission error. The comment notes that the suite may run as root, so a real permission denial is not reliable.
- The tests rely on Jest globals (`jest`, `beforeEach`, `describe` and so on), which are not imported.
