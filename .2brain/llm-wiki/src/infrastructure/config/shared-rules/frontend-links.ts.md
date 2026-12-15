---
source: src/infrastructure/config/shared-rules/frontend-links.ts
source_sha256: 6875ad3d0f49e521e42aa8be9985c4557c05a213cd345543571d41fdac3b6aad
context_sha256: 4d82692d66ccd77a4cf370fdb31969fa329fd03c106af46d3c0c20667ed63519
generated_at: 2026-12-14T10:38:02.811066+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/frontend-links.ts

## Purpose
Defines the Zod schema for `shared/rules/frontend-links.generated.yaml`. That file lists the frontend paths that mails link to (and that a sitemap uses, where the `sitemap` module exists), the staff screens a work-notice mail points at, and the public pages that take no id. The YAML is assembled from a root file plus one `frontend-links.yaml` per module, so which rows exist depends on which modules are present.

## Key elements
- `linkTemplate`: a Zod string with `min(1)`, i.e. a non-empty path template.
- `frontendLinksSchema`: a `z.strictObject` (unknown keys are rejected) with three fields:
  - `links`: a record of string to `linkTemplate`, one path template per kind of link, under the frontend's `/<locale>/`.
  - `staffPages`: a record of string to `linkTemplate`, the staff screens a work-notice mail links to, also under `/<locale>/`.
  - `staticPages`: an array of strings for public pages that take no id. The empty string is the home page.

## Relationships
- `src/infrastructure/http/frontend-link.ts`: the module header says the module that reads a row checks it, via `ownLinkRows` in that file. This schema does not validate row names itself.
- `src/infrastructure/config/shared-rules/registry.ts`: a neighbor in the shared-rules graph. The file content does not show how the schema is wired in.
- `src/modules/account/config.ts`, `src/modules/users/config.ts` and `src/modules/notes/sitemap.ts`: graph neighbors that depend on the link rows. `src/modules/notes/sitemap.ts` fits the sitemap use mentioned in the header.
- `tests/unit/infrastructure/http/frontend-link.test.ts`: a neighbor that tests the frontend-link behavior.

## Notes
- The `links` and `staffPages` records are open, with no fixed key set. A row's existence and validity are enforced by the consuming module, not here.
- This file may use relative imports only, because of `src/infrastructure/config/shared-rules/load.ts`.
