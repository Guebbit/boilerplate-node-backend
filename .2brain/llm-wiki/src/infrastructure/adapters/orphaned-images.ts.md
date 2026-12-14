---
source: src/infrastructure/adapters/orphaned-images.ts
source_sha256: 56e4fe3e5a4907f3e107439be99ab33c607afa5760763afdce897c58fba48c0c
context_sha256: 80fb38a75cf47c0c91f3cc1e47df26a481a05f55381f406893f224f8c26ff052
generated_at: 2026-12-14T07:44:40.711966+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/orphaned-images.ts

## Purpose
Implements the sweep behind the nightly `reap:orphaned-images` job. It deletes stored images that no live document references. Orphans come from refused uploads that never reached their close hook, replayed creates whose retry upload stays behind, and throwaway Mongo databases (`npm run demo`, e2e) reseeded under files on a persistent disk. The logic lives here, as a tested function, instead of inside a cron script.

## Key elements
- `reapOrphanedImages(collections)` is the exported entry point.
  - It builds the set of referenced filenames, then calls `imageStore.reapUnreferenced(keep, MIN_AGE_MS)`.
  - It logs `Orphaned images cleaned.` at info level and returns an `OrphanSweep`.
  - `collections` is expected to be the keys of `resolveImageTargets`, so a new module with an image needs no change here.
- `OrphanSweep` is the returned interface: `originalsChecked`, `originalsReaped`, `thumbnailsChecked`, `thumbnailsReaped`.
- `referencedFilenames(collections)` is internal.
  - It reads `imageUrl` and `thumbnailUrl` from every document in each collection via the raw `mongoose.connection.db` driver.
  - It returns a `Set` of `path.basename(url)` values, with extensions, never full paths.
- `MIN_AGE_MS` is internal and equals `HOUR_MS`. Files younger than this are never swept.

## Relationships
- `image-store.ts`: this file calls the `imageStore` export from it to do the actual scanning and deletion. It works in whichever store `NODE_MEDIA_DRIVER` selects. This file only supplies the keep-set and the minimum age.
- `time.ts`: supplies `HOUR_MS` for the minimum age.
- `logger.ts`: used to log the sweep counts.
- `src/app/jobs.ts`: a graph neighbor, presumably the scheduler that runs this sweep (not visible in this file).
- `tests/integration/orphaned-images.test.ts`: tests the sweep.
- `tests/unit/scripts/contracts/client-collections-values.test.ts`: related by the dependency graph. This file does not show how.

## Notes
- If there is no database connection, `referencedFilenames` throws. An empty reference list would read as "nothing is wanted" and delete every image over an hour old from a store shared by several replicas.
- It reads collections with the raw driver rather than any module's repository, so it can reach every collection generically. The comment says `image.worker.ts` is under the same constraint.
- The only test for deletion is whether a document still names the file. Age is not a signal, because promoted images are durable. The one-hour grace period exists because an upload is promoted a moment before its row is saved.
- `images/seed/` and `images/system/` are never touched. The store only handles files directly under `images/` and under the thumbnails folder.
- The `logger.info` call is marked `// Stryker disable next-line all`, so mutation testing skips it.
