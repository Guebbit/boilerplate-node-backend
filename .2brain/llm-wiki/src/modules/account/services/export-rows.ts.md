---
source: src/modules/account/services/export-rows.ts
source_sha256: 6beba9a1fa01ef0b8db16f1212374f046296e9a8df03fa8d017dcb3122ca2a9c
context_sha256: 8bc51dd1548eb24638b1bc5080773cc5ae7ca7f46d3bc651cfee2777aa97a05a
generated_at: 2026-12-14T11:19:36.757146+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/export-rows.ts

## Purpose
Handles deletion of account export rows and their files. It holds the single row-and-file delete that the export request, the erasure path and the reaper all share, plus the nightly reaper. It is kept separate from `./export.ts` so the module barrel can publish the reaper without also publishing the export build, which reaches every sibling's data.

## Key elements
- `removeRow(row)`: deletes the export's file via `removeExport(row.file)`, then deletes the row via `accountExportRepository.deleteById(String(row._id))`.
- `reapExpiredExports()`: the nightly `reap:account-exports` job. It deletes every export past its retention (file and row), then sweeps stray files with the age sweep. It resolves to `{ rows, files }`: the number of rows deleted and the number of stray files the sweep deleted.
- `REAP_BATCH` (200, not exported): the number of due rows fetched per reaper query.

## Relationships
- `src/modules/account/services/export-store.ts`: supplies `removeExport`, which deletes one file, and `reapExports`, which does the age-based sweep of files that no row points at.
- `src/modules/account/config.ts`: `exportRetentionMs()` gives the retention passed to the age sweep.
- `src/modules/account/repository.ts`: supplies `accountExportRepository` (`findExpired`, `deleteById`) and the `AccountExportRow` type.
- `src/modules/account/services/export.ts`: the module doc names it as the sibling this file is kept apart from. This file does not import it.
- `src/modules/account/services/index.ts`: the module barrel, which publishes the reaper (per the module doc).
- `src/modules/account/jobs.ts`: the module doc and the `reapExpiredExports` doc comment describe the nightly `reap:account-exports` job. This file does not import it.
- `src/modules/account/tests/integration/export.test.ts`: the integration test for the export module.

## Notes
- **Delete order:** the file goes first, then the row. A row with no file is harmless because the reaper clears it. A file with no row is invisible to the account and can only be cleared by the age sweep.
- **Batched drain:** the reaper calls `findExpired(new Date(), 200)` repeatedly. Each batch is deleted in parallel with `Promise.all`. It stops when a batch returns fewer than 200 rows.
- **Age sweep runs last:** it runs only after the row drain finishes. Its count is reported as `files`.
- See `docs/modules/account.md#data-export` for the wider design.
