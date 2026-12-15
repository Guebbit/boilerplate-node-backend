---
source: src/modules/notes/sitemap.ts
source_sha256: 4783c57b3a7b43df59609fbf56badaf1ddef72c7be2c3904ae8016fac83076af
context_sha256: cc91733aaa0bcb4e5eff935984d21d2c98ff405cb542a9df95a3e49b302a8ef1
generated_at: 2026-12-14T12:04:25.444327+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/sitemap.ts

## Purpose
Defines the sitemap source for the notes module. It lists every published note at its public page so search engines can find it. Drafts and archived notes have no public page, so they are left out.

## Key elements
- `LINKS` (module-private): the path template for the public note page. It is read from this module's own row of `frontend-links.yaml` via `ownLinkRows('links', { notePublished: linkTemplate })`.
- `notesSitemapSource` (exported, typed `SitemapSource`): the `notes` sitemap source.
  - `count`: `noteRepository.countPublished`.
  - `page(page, size)`: takes 1-based pages and calls `noteRepository.publishedPage((page - 1) * size, size)`. Each row becomes `{ path, lastmod }`. `path` is `fillPath(LINKS.notePublished, { id })` and `lastmod` is the note's `updatedAt`.

## Relationships
- `@kernel/registry`: supplies the `SitemapSource` type that this export implements.
- `@infrastructure/http/frontend-link`: supplies `ownLinkRows`, `linkTemplate` and `fillPath`, which build the public URL paths.
- `./repository`: `noteRepository` supplies `countPublished` and `publishedPage`. Those methods decide which notes count as published and in what order they come back.
- `src/infrastructure/config/shared-rules/frontend-links.ts`, `src/modules/notes/module.ts` and `src/modules/notes/tests/integration/sitemap.test.ts` are graph neighbors. This file doesn't import or reference any of them, so I can't say how they use it.

## Notes
- Ordering is "oldest id first", according to the doc comment. The ordering itself comes from the repository query, not from this file.
- `page` is 1-based, and the offset is computed here as `(page - 1) * size`.
- Only `id` and `updatedAt` are used from each row.
- The doc points to `docs/modules/notes.md#the-sitemap` for more detail.
