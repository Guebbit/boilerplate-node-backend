---
source: src/infrastructure/adapters/orphaned-images.ts
source_sha256: 56e4fe3e5a4907f3e107439be99ab33c607afa5760763afdce897c58fba48c0c
context_sha256: 80fb38a75cf47c0c91f3cc1e47df26a481a05f55381f406893f224f8c26ff052
generated_at: 2026-12-14T10:35:18.296485+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/orphaned-images.ts

## Purpose
Implements the nightly `reap:orphaned-images` job's work as a testable function. It deletes stored images (originals and thumbnails) that no live document references. Orphans arise from refused uploads that never reached their close hook, replayed creates whose retry upload stays behind, and throwaway Mongo databases reseeded under files on a persistent disk.

## Key elements
- `reapOrphanedImages(collections)` is the exported entry point. It builds the keep-set, calls `imageStore.reapUnreferenced(keep, MIN_AGE_MS)`, logs the result, and returns an `OrphanSweep`.
- `OrphanSweep` is an exported interface with `originalsChecked`, `originalsReaped`, `thumbnailsChecked` and `thumbnailsReaped`.
- `referencedFilenames(collections)` is internal. It reads `imageUrl` and `thumbnailUrl` from every document in each collection, using the raw Mongoose driver connection (`mongoose.connection.db`). It returns the set of `path.basename` values.
- `MIN_AGE_MS` is `HOUR_MS`. Files younger than this are never swept.

## Relationships
- `src/app/jobs.ts` is the likely caller, as the job scheduler. It would pass the collections list; the doc comment says these are `resolveImageTargets`'s keys.
- `src/infrastructure/adapters/image-store.ts` supplies `imageStore`, whose `reapUnreferenced` method does the actual scan and delete in whichever store `NODE_MEDIA_DRIVER` selects. This file only supplies the keep-set and minimum age.
- `src/domain-primitives/time.ts` supplies `HOUR_MS`.
- `src/infrastructure/adapters/logger.ts` supplies `logger`, which records "Orphaned images cleaned." with the sweep counts.
- `tests/integration/orphaned-images.test.ts` tests the sweep. `tests/unit/scripts/contracts/client-collections-values.test.ts` is also a graph neighbor, but the file content doesn't show how it relates.

## Notes
- If there is no DB connection, `referencedFilenames` throws. An empty keep-set would otherwise make the sweep delete every image over an hour old from a store that several replicas share.
- Matching is by basename only, because a promoted URL and the file on disk share only their basename.
- Age is not a signal for wanting an image beyond the one-hour grace period, which covers the gap between an upload being promoted and its row being saved. The only real test is whether a document still names it.
- `images/seed/` and `images/system/` are left alone. The store only touches files directly under `images/` and under the thumbnails folder.
- It reads collections with the raw driver rather than module repositories so it can cover any collection generically. `image.worker.ts` is under the same constraint.
- The logger call is marked `Stryker disable` for mutation testing.
