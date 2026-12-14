---
source: src/modules/notes/sitemap.ts
source_sha256: 4783c57b3a7b43df59609fbf56badaf1ddef72c7be2c3904ae8016fac83076af
context_sha256: cc91733aaa0bcb4e5eff935984d21d2c98ff405cb542a9df95a3e49b302a8ef1
generated_at: 2026-12-14T08:17:37.675472+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/sitemap.ts

## Purpose
Defines the notes module's sitemap source: the list of public note pages that search engines may find. Only published notes are listed. Drafts and archived notes have no public page, so they are left out.

## Key elements
- `LINKS` (module-private): the module's own row of the frontend links config, read with `ownLinkRows('links', { notePublished: linkTemplate })`. It holds the path template for a note's public page.
- `notesSitemapSource` (exported, typed `SitemapSource`): the `notes` sitemap source.
  - `count`: `noteRepository.countPublished`.
  - `page(page, size)`: converts the 1-based page number to an offset (`(page - 1) * size`) and calls `noteRepository.publishedPage(offset, size)`. Each row becomes `{ path, lastmod }`. `path` is `fillPath(LINKS.notePublished, { id })` and `lastmod` is the note's `updatedAt`.

## Relationships
- `src/kernel/registry.ts`: provides the `SitemapSource` type that this file implements. The registry presumably collects the source, but that wiring is not visible here.
- `src/infrastructure/http/frontend-link.ts`: supplies `ownLinkRows`, `linkTemplate` and `fillPath`, which resolve and fill the public URL path.
- `src/infrastructure/config/shared-rules/frontend-links.ts`: a neighbor in the graph. The `LINKS` comment describes the row as this module's own row of the frontend links config, so this file is likely tied to it.
- `src/modules/notes/repository.ts`: `noteRepository` provides `countPublished` and `publishedPage`, which do the data access.
- `src/modules/notes/module.ts`: a graph neighbor. The source is probably registered there, but this file does not show it.
- `src/modules/notes/tests/integration/sitemap.test.ts`: the integration test for this source.

## Notes
- Ordering is "oldest id first", as the doc comment on `notesSitemapSource` states. The ordering itself comes from the repository's `publishedPage`.
- `page` is 1-based.
- Further documentation is referenced at `docs/modules/notes.md#the-sitemap`.
