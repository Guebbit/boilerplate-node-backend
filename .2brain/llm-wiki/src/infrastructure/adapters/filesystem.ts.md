---
source: src/infrastructure/adapters/filesystem.ts
source_sha256: c0d573b85e18894f0c81b3e06be3455668f19165ac85364c76618aee9664ab1f
context_sha256: a4a755e9ec65571a3794685796208357a17fffd015e42a8e2cc297a26e21e926
generated_at: 2026-12-14T10:31:21.799235+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/filesystem.ts

## Purpose
Small, dependency-light filesystem helpers shared by every adapter that touches disk. They centralize the cross-mount move fallback, the log-and-swallow delete pattern, an atomic write, and two directory sweeps (age-based and reference-based). That way no adapter has to re-derive them.

## Key elements
- `moveFile(source, destination)`: tries `rename`. On `EXDEV` (e.g. a tmpfs upload staging dir and a mounted public volume) it falls back to `copyFile` then `unlink`. It **throws** on any failure. The destination directory must exist.
- `deleteFile(filePath)`: wraps the toolkit's `deleteFile` (`@guebbit/js-toolkit`). Errors are logged at `error` level, with the Error kept nested under `error` so `redactFormat` and `serializeError` handle it. It never throws. Used to clean up multer uploads.
- `unlinkIfPresent(filePath, message, fields)`: unlinks a file and resolves `true` if it was deleted. `ENOENT` resolves `false` silently. Any other error logs a `warn` with the caller's `message` and `fields`, then resolves `false`. It never throws.
- `writeFileAtomically(target, write)`: calls `write` with a sibling temp path (`<target>.<12 hex chars>.tmp`), then renames it over `target`. On failure it removes the temp file via `unlinkIfPresent` and rethrows.
- `toPosixPath(value)`: replaces every backslash with `/` to turn a filesystem path into a URL path.
- `ReapResult`: `{ checked, reaped }` counts returned by the sweeps.
- `reapDirectory(root, cutoffMs, label)`: deletes regular files directly under `root` whose `mtime` is at or before `cutoffMs`. A missing `root` is logged at `info` and reported as zero. Subdirectories are skipped. Files that vanish mid-sweep (`ENOENT`) are ignored. Other errors propagate.
- `pruneUnreferenced(root, keep, minAgeMs = 0)`: deletes regular files directly under `root` whose basename is not in `keep`. Files younger than `minAgeMs` are spared. A missing `root` yields nothing to do. Per-file failures are logged and the file is left in place.

## Relationships
- Imports `logger` from `src/infrastructure/adapters/logger.ts` for all error, warn and info output.
- The comments name callers for specific helpers:
  - The `reap:quarantine` job is the caller of `reapDirectory`.
  - The `reap:orphaned-images` job is the caller of `pruneUnreferenced`.
  - `deleteFile` cleans up multer uploads, and uploads are staged then moved with `moveFile`.
- The listed neighbors (`src/app/jobs.ts`, `image-store.ts`, `remote-image.ts`, `upload.ts`, `export-store.ts`) are in the same dependency graph. The file itself does not import any of them.

## Notes
- `moveFile` and `writeFileAtomically` throw, while `deleteFile` and `unlinkIfPresent` do not. Choose by whether a failure matters to the caller.
- `moveFile` copies before it unlinks, so a crash leaves a stale staged file rather than a lost upload.
- Atomic writes rely on the temp file being in the same directory as `target`. The random suffix prevents concurrent writers from colliding.
- `toPosixPath` is a literal replace and is safe only because upload filenames are random hex. It is not a general path normalizer.
- Both sweeps are flat. They do not recurse and they ignore subdirectories.
- In `pruneUnreferenced`, the age check applies only when `minAgeMs > 0`.
