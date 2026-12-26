---
source: src/modules/notes/tests/integration/sitemap.test.ts
source_sha256: 6fcc2241baecdf05151f1f2f9483a12eb2ca332ede34925bfcadd2a04a6e0a8c
context_sha256: 5e0769c61feddf2f1de58e6651819a0a37fd1bc5e0bf1ab5cc0e634d12c7cffd
generated_at: 2026-12-25T00:25:42.322146+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/integration/sitemap.test.ts

## Purpose
Integration tests for `notesSitemapSource`, the notes module's contribution to the sitemap. They check that only published notes are listed, each at its public page path, and that paging is stable. The sitemap's own behavior is tested elsewhere. This file covers only the notes source.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `owner()`: returns a random ObjectId hex string for use as a note's `userId` when the owner doesn't matter.
- Test cases in `describe('the notes sitemap source')`:
  - **Published note listing**: a published note appears in `page(1, 10)` with `path` `notes/published/<id>` and `lastmod` equal to the stored note's `updatedAt`. `count()` returns 1.
  - **Exclusion**: draft notes (the default status from `createNote`) and `NoteStatus.archived` notes are excluded. `count()` is 0 and `page(1, 10)` is `[]`.
  - **Paging**: with 3 published notes, `page(1, 2)` returns 2 entries and `page(2, 2)` returns 1. Concatenated, they match the note ids sorted ascending, mapped to `notes/published/<id>`. `count()` is 3.

## Relationships
- Exercises `notesSitemapSource` (`count()`, `page(page, size)`) from `src/modules/notes/sitemap.ts`.
- Uses `createNote` and `readNote` from `src/modules/notes/tests/factories.ts` to seed and re-read notes.
- Uses `NoteStatus` from `@types` (`src/types/index.ts`).
- Uses `setupTestDb` from `tests/support/setup-test-db.ts`.

## Notes
- The expected order is the sorted string ids. Since ids are ObjectIds, this implies the source orders by `_id`.
- The paging test relies on `Array.prototype.toSorted`.
