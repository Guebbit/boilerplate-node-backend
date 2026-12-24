---
source: src/modules/notes/tests/integration/sitemap.test.ts
source_sha256: 6fcc2241baecdf05151f1f2f9483a12eb2ca332ede34925bfcadd2a04a6e0a8c
context_sha256: 61bec8ae961b61813223abf7f1cfd20fcf53aa16656c87d66b0b6517617ac010
generated_at: 2026-12-24T04:29:09.841860+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/sitemap.test.ts

## Purpose
Integration tests for the notes module's sitemap source (`notesSitemapSource`). They check that only published notes are listed, that each appears at its public page path, and that results can be paged. The sitemap's own files have separate tests, and this file covers only the notes source.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `owner()`: local helper that returns a fresh random ObjectId hex string, used as `userId` where the owner doesn't matter.
- Test: **published note listing**. It creates a published note, then expects `page(1, 10)` to return an entry with `path` `notes/published/<id>`. The entry's `lastmod` must equal the stored note's `updatedAt`, and `count()` must be 1.
- Test: **exclusions**. A draft note (the factory default) and an archived note are created. `count()` is 0 and `page(1, 10)` is `[]`.
- Test: **paging**. Three published notes are created. `page(1, 2)` returns 2 entries and `page(2, 2)` returns 1, and `count()` is 3. The concatenated paths must equal the sorted ids mapped to `notes/published/<id>`, which shows the order is stable and sorted by id.

## Relationships
- `src/modules/notes/sitemap.ts`: the unit under test. The file uses its `notesSitemapSource` with `page(pageNumber, size)` and `count()`.
- `src/modules/notes/tests/factories.ts`: supplies `createNote` to seed notes and `readNote` to read back the stored `updatedAt`.
- `src/types/index.ts`: supplies the `NoteStatus` enum (`published`, `archived`), imported through the `@types` alias.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, imported through the `@tests/setup-test-db` alias.

## Notes
- Page numbers are 1-based (`page(1, …)` is the first page).
- The tests assume the database is empty at the start of each test. Counts of 0, 1 and 3 are asserted exactly, so `setupTestDb` must provide isolation between tests.
- `toSorted()` is used for the expected order, which assumes a Node version that supports it.
