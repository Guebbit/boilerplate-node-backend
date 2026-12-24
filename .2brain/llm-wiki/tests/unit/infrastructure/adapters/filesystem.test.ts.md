---
source: tests/unit/infrastructure/adapters/filesystem.test.ts
source_sha256: 85b512e5ac8dc1a7cfbe5d89dc4ba5c5bc58624d823148f21f770b3b4ca204b3
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:40:18.109588+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/filesystem.test.ts

## Purpose
Unit tests for the filesystem adapter at `@infrastructure/adapters/filesystem`. The tests focus on `moveFile`, which has to work across device boundaries. Uploads are staged in the system temp directory, which is often a tmpfs, and then committed to the public directory on a different device. On a typical Linux deployment the `EXDEV` copy-then-unlink fallback is therefore the path that normally runs. The file also covers `toPosixPath`, `reapDirectory` and `pruneUnreferenced`.

## Key elements
- **Setup/teardown**
  - `root` is a fresh `mkdtemp` directory created in `beforeEach` and removed in `afterEach`.
  - `stage(name, contents)` writes a file under `root` and returns its path.
  - `afterEach` also calls `jest.dontMock('node:fs/promises')` and `jest.resetModules()`. This stops a `doMock` from leaking into later cases.
  - Every test imports the adapter dynamically, so mocks apply to a fresh module instance.
- **`moveFile`**
  - The source is removed and the destination keeps its contents.
  - An existing destination is overwritten.
  - It throws when the destination directory doesn't exist. The comment says a silent failure would let the database record a URL for missing bytes.
  - The cross-device cases mock `rename` to reject:
    - With `EXDEV`, it falls back to copy-then-unlink and gives the same outcome as the fast path.
    - With `EACCES`, the error is rethrown and not retried as a copy.
- **`toPosixPath`**
  - It rewrites all backslashes to `/`.
  - It is idempotent on paths that are already POSIX.
  - It leaves paths with no separators unchanged.
- **`reapDirectory(dir, cutoff, label)`**
  - It returns `{ checked, reaped }`.
  - It deletes only files whose mtime is at or before the cutoff, with mtimes set via `utimes`.
  - It leaves subdirectories alone.
  - It skips entries that `stat` reports as gone, such as a dangling symlink standing in for a file deleted mid-sweep.
  - A missing directory gives `{ checked: 0, reaped: 0 }` and doesn't throw.
- **`pruneUnreferenced(dir, keep, minAgeMs?)`**
  - It deletes files whose names are not in the `keep` set.
  - It leaves subdirectories alone.
  - A missing directory gives zero counts.
  - With a minimum age, a young unreferenced file is left for the next sweep.
  - If `stat` is mocked to fail with `EACCES`, the file is kept and a warning is logged with `{ file, error }`.
  - A further case, which starts with `stat` forced to `ENOENT` for a file that vanished between listing and stat, is cut off in the visible content.

## Relationships
- It imports `@infrastructure/adapters/filesystem` as the unit under test.
- It has no graph neighbors. Beyond the adapter, it relies only on Node built-ins (`node:fs/promises`, `node:fs`, `node:os`, `node:path`) and Jest globals.

## Notes
- The cross-device case is forced by mocking `rename`. Whether the temp directory and repository share a filesystem depends on the host, so the test doesn't rely on that.
- The `EACCES` stat test is mocked because the suite may run as root, where a real permission denial can't be produced.
- Both `reapDirectory` and `pruneUnreferenced` report `checked` as every entry examined, including skipped ones. Subdirectories count as checked but not reaped.
