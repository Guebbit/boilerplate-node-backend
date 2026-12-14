---
source: src/infrastructure/adapters/filesystem.ts
source_sha256: c0d573b85e18894f0c81b3e06be3455668f19165ac85364c76618aee9664ab1f
context_sha256: f5a453e83020a0b62aa5c1ca49666cef2c0511eace89ba5a7b57828393fbfef7
generated_at: 2026-12-14T07:40:53.491240+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/filesystem.ts

## Purpose
Small, dependency-light filesystem helpers shared by other disk-touching adapters: a cross-mount move, a non-throwing delete, an atomic write, and two directory sweeps (age-based and reference-based). It centralises the `EXDEV` fallback, the log-and-swallow pattern, and the `readdir`/`stat`/`unlink` loop so adapters don't re-implement them.

## Key elements
- `moveFile(source, destination)`: tries `rename`; on `EXDEV` only, falls back to `copyFile` then `unlink` (so a crash leaves a stale staged file rather than a lost upload). Throws on any failure. The destination's directory must exist.
- `deleteFile(filePath)`: wraps the toolkit's `deleteFile` from `@guebbit/js-toolkit`. Errors are logged at `error` level and never thrown. Used to clean up multer uploads after failed validation.
- `unlinkIfPresent(filePath, message, fields)`: unlinks a file and resolves `true` if deleted. `ENOENT` resolves `false` silently. Any other error is logged as a warning, using the caller's `message` and `fields`, and resolves `false`.
- `writeFileAtomically(target, write)`: calls `write` with a sibling temp path (`<target>.<random hex>.tmp`), then renames it over `target`. On failure it removes the temp file and rethrows.
- `toPosixPath(value)`: replaces every backslash with `/`.
- `ReapResult`: `{ checked, reaped }` counts returned by the sweeps.
- `reapDirectory(root, cutoffMs, label)`: deletes regular files directly under `root` whose `mtime` is at or before `cutoffMs`. A missing `root` is logged at info level and reported as zero. Subdirectories are skipped. Files that vanish mid-sweep (`ENOENT`) are ignored. Other errors propagate.
- `pruneUnreferenced(root, keep, minAgeMs = 0)`: deletes files directly under `root` whose basename is not in `keep`. Files younger than `minAgeMs` are spared. A missing `root` returns zero counts without logging. Subdirectories are skipped.

## Relationships
- `logger.ts`: provides `logger`. It is used for `error` in `deleteFile`, `warn` in `unlinkIfPresent` and `pruneUnreferenced`, and `info` in `reapDirectory`.
- `jobs.ts`: the comments name the reapers `reap:quarantine` (which uses `reapDirectory`) and `reap:orphaned-images` (which uses `pruneUnreferenced`). Jobs are the likely callers, but the call sites are not visible here.
- `upload.ts`: the comments say `deleteFile` cleans up multer uploads after a failed validation, and that `moveFile` handles uploads staged on tmpfs. The exact callers are not shown here.
- `image-store.ts` / `remote-image.ts`: these are neighbors in the graph and likely consumers of the move, atomic-write and prune helpers. The file itself does not show which helpers each one uses.

## Notes
- Throwing differs by function. `moveFile`, `writeFileAtomically` and the sweeps throw on unexpected errors. `deleteFile` and `unlinkIfPresent` never throw.
- Errors are passed to the logger nested under `error`, never spread. `redactFormat` routes them to `serializeError`, which keeps stacks out of production logs.
- `toPosixPath` is a literal backslash replacement. It is safe only because upload filenames are random hex and never contain backslashes.
- Atomic write relies on a same-directory `rename` being atomic on POSIX. The temp file is a sibling of `target` for that reason.
- In `pruneUnreferenced`, the age check only applies when `minAgeMs > 0`. Without a grace period, a file stamped in the same millisecond would not count as young.
- Sweeps are flat: they do not recurse into subdirectories.
