---
source: src/modules/notes/tests/integration/sitemap.test.ts
source_sha256: 6fcc2241baecdf05151f1f2f9483a12eb2ca332ede34925bfcadd2a04a6e0a8c
context_sha256: 23a4b485d5276173f3be557514db11bb8f409d523d129498f4849ebc2a425eb9
generated_at: 2026-12-14T08:18:38.860034+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/sitemap.test.ts

## Purpose
Integration tests for `notesSitemapSource`, the notes module's contribution to the sitemap. They check that only published notes are listed, each at its public page path, and that results are paginated in a stable order. Tests run against a real test database.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `owner()`: helper that returns a fresh random `ObjectId` hex string, used as `userId` where the owner doesn't matter.
- Test: **published note** – a published note appears as `notes/published/<id>`, with `lastmod` equal to the stored note's `updatedAt`. `count()` returns 1.
- Test: **drafts and archived notes** – a draft and an archived note are excluded. `count()` is 0 and `page(1, 10)` returns `[]`.
- Test: **pagination** – three published notes with `page(1, 2)` and `page(2, 2)` return 2 and 1 entries. Together they match the ids sorted ascending (`toSorted()`) mapped to `notes/published/<id>`. `count()` is 3.

## Relationships
- `src/modules/notes/sitemap.ts`: provides `notesSitemapSource`, the unit under test. The tests use its `page(pageNumber, size)` and `count()` methods. Entries expose `path` and `lastmod`.
- `src/modules/notes/tests/factories.ts`: `createNote` inserts notes with a given `userId`, `status` and `publishedAt`. `readNote` loads the stored note to compare `updatedAt`.
- `src/types/index.ts`: supplies the `NoteStatus` enum (`published`, `archived`). The tests import it through the `@types` alias.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, imported via `@tests/setup-test-db`.
- `scripts/contracts/openapi-extensions.ts`: the test file has no visible interaction with it.

## Notes
- `page` is 1-indexed, as the calls show: `page(1, …)` is the first page.
- The pagination test expects results ordered by id ascending as strings (`ids.toSorted()`). It would fail if the source's ordering were unstable or ordered differently.
- A note created without a status is treated as a draft here. The draft case relies on `createNote`'s defaults.
- The module header says the sitemap's own files are tested elsewhere (by `sitemap`'s tests). This file covers only the notes source.
