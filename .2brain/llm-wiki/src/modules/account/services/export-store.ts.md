---
source: src/modules/account/services/export-store.ts
source_sha256: fb2f8248426b4cba00ff8bf574d753ae9bbdd46bc10b61a8b0baff36ef870762
context_sha256: 65d3008998f3c718842d1f782c3fc6106192af8cd8ff7c8accf2db0b664f19ef
generated_at: 2026-12-14T11:19:51.238983+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/export-store.ts

## Purpose
Disk-backed store for built personal-data exports. A file lives here until it is downloaded or expires. It is a regenerable copy, not a record: the Mongo export row holds ownership and readiness, and the file is never backed up. Writing and reading are both streamed, so the whole file is never held in memory.

## Key elements
- `writeExport(name, produce)`: builds a file piece by piece. `produce` receives an `append` function that writes to a temporary file in the same directory. The temp file is renamed over the final name only if `produce` resolves. It creates the root directory if it is missing. It rejects for a name the store would not write.
- `openExport(name)`: returns a `Readable` stream, or `undefined` if the file is absent (`ENOENT`) or the name is invalid. Other errors are rethrown.
- `removeExport(name)`: deletes one file and returns whether one was actually deleted. An absent file or an invalid name returns `false`.
- `reapExports(retentionMs)`: deletes every file last modified at or before `now - retentionMs`. It returns a `ReapResult` with the counts checked and deleted.
- `AppendExport`: the type of the `append(text)` callback passed to `produce`.
- Internal helpers:
  - `exportRoot()`: resolves `NODE_ACCOUNT_EXPORT_STORE_PATH` from `exportStoreConfig()`.
  - `NAME_PATTERN`: `/^[\w-]{1,80}\.json$/`.
  - `resolveName()`: maps a name to a path inside the root, or `undefined`.
  - `produceInto()`: opens the temp file, runs `produce`, and always closes the handle.

## Relationships
- `src/infrastructure/adapters/filesystem.ts`: supplies `writeFileAtomically` (temp-file and rename), `unlinkIfPresent`, `reapDirectory` and the `ReapResult` type. This file adds the naming rules and the streaming on top.
- `src/modules/account/config.ts`: supplies `exportStoreConfig()`, which gives the storage root path.
- The tests are in `src/modules/account/tests/unit/export-store.test.ts`.
- The other neighbors (`src/modules/account/services/export-job.ts`, `src/modules/account/services/export-rows.ts`, `src/modules/account/services/export.ts`, `src/infrastructure/config/fields.ts`) are not imported here, so this file shows no direct interaction with them. The comments say the Mongo row records ownership and readiness, and that `reap:account-exports` uses `reapExports` for files no record points at.

## Notes
- Name safety: names must match `<slug>.json` (word characters or hyphens, 1–80 characters), for example `<recordId>.json`. Anything else is never joined onto a path, so callers cannot escape the root.
- The root must be outside `NODE_PUBLIC_PATH`. The default path is dev-only, so mount a volume in deployments.
- Files are plaintext on disk by design. At-rest protection is left to the host (see `docs/understand/defences/http-and-caches.md`).
- `append` uses `FileHandle#write`, which resolves once the bytes are handed to the OS, so a slow disk paces the producer without a drain handler.
- A failed build leaves no final file. Readers see either no file or a whole one.
- Reaping goes by modification time, so a file's retention counts from when it was built. It also cleans up abandoned temp files.
- A delete racing the reaper is treated as normal.
