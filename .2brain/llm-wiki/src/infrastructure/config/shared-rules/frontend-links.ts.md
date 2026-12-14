---
source: src/infrastructure/config/shared-rules/frontend-links.ts
source_sha256: 6875ad3d0f49e521e42aa8be9985c4557c05a213cd345543571d41fdac3b6aad
context_sha256: a827909120fff624d1bb4a1e40ae4b74138daadf3fe9f2673c3a07468e035261
generated_at: 2026-12-14T07:47:18.939861+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/frontend-links.ts

## Purpose
Defines the Zod schema for `shared/rules/frontend-links.generated.yaml`. That file lists the frontend paths that mails link to (and a sitemap, where the `sitemap` module exists), the staff screens that work-notice mails point at, and public pages that take no id. The YAML is assembled from a root file plus one `frontend-links.yaml` per module, so which rows exist depends on which modules are present.

## Key elements
- `linkTemplate`: a `z.string().min(1)`, i.e. a non-empty path template.
- `frontendLinksSchema`: a `z.strictObject` (unknown keys are rejected) with three fields:
  - `links`: a record of link kind to path template, under the frontend's `/<locale>/`.
  - `staffPages`: a record of name to path template for the staff screens a work-notice mail links to, also under `/<locale>/`.
  - `staticPages`: an array of strings for public pages with no id. The empty string is the home page.

## Relationships
- `src/infrastructure/http/frontend-link.ts`: the module that reads the rows validates them itself with `ownLinkRows`. This schema only checks the overall shape.
- `src/modules/notes/sitemap.ts` and `tests/unit/infrastructure/http/frontend-link.test.ts` are graph neighbors. The file itself shows no direct interaction with them beyond the sitemap rows described above.
- `src/infrastructure/config/shared-rules/registry.ts`: a neighbor in the shared-rules directory. The schema is presumably registered there, but that is not visible in this file.

## Notes
- The `links` and `staffPages` records are open: keys are arbitrary strings, so the set of rows varies with the modules present. Per-row validation is left to the reading module.
- Use relative imports only in this file, as required by the shared-rules loader.
