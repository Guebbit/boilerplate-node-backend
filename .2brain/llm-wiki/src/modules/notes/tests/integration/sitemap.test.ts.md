---
source: src/modules/notes/tests/integration/sitemap.test.ts
source_sha256: 6fcc2241baecdf05151f1f2f9483a12eb2ca332ede34925bfcadd2a04a6e0a8c
context_sha256: 5c794c9f4e62846fd4baaf8c7a2af571d4f7c3bd20631e5db001ad2e6f149fbf
generated_at: 2026-12-14T12:05:56.732934+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/sitemap.test.ts

## Purpose
Integration tests for `notesSitemapSource`, the notes module's contribution to the sitemap. They check that only published notes are listed, each at its public page path, and that paging is sliced and ordered consistently. The sitemap's own behaviour is tested elsewhere; this file covers only the notes source.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `owner()`: helper that returns a fresh random `ObjectId` hex string. It supplies a `userId` for notes whose owner doesn't matter.
- Test: **published note listing**. It creates a published note, then checks that `page(1, 10)` returns an entry with `path` `notes/published/<id>` and `lastmod` equal to the stored note's `updatedAt`. It also checks that `count()` is 1.
- Test: **drafts and archived notes excluded**. A default-status note (a draft) and an archived note give `count()` 0 and an empty `page(1, 10)`.
- Test: **paging**. It creates three published notes and reads pages 1 and 2 with size 2. The pages hold 2 and 1 entries, and `count()` is 3. Concatenated, the paths match the ids sorted ascending (`ids.toSorted()`), so the order is stable.

## Relationships
- `src/modules/notes/sitemap.ts`: provides `notesSitemapSource`, the unit under test. The tests use its `page(pageNumber, pageSize)` and `count()` methods.
- `src/modules/notes/tests/factories.ts`: provides `createNote` for seeding notes and `readNote` for reading back the stored `updatedAt`.
- `src/types/index.ts`: provides the `NoteStatus` enum (`published`, `archived`), imported through the `@types` alias.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported through the `@tests/setup-test-db` alias.

## Notes
- Page numbers are 1-based (`page(1, …)` is the first page).
- The listed path has no leading slash: `notes/published/<id>`.
- The stable ordering asserted is by id, sorted as strings.
