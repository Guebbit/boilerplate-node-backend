---
source: src/infrastructure/config/shared-rules/frontend-links.ts
source_sha256: 6875ad3d0f49e521e42aa8be9985c4557c05a213cd345543571d41fdac3b6aad
context_sha256: 27863462189a23fb0f5c30f5acfa704b21c290aa2abb66ea5f4097c8ca8f174a
generated_at: 2026-12-29T06:04:47.445481+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/frontend-links.ts

## Purpose
Defines the zod schema for `shared/rules/frontend-links.generated.yaml`. That file lists the frontend paths a mail links to (and a sitemap, where the `sitemap` module exists), the staff screens a work-notice mail points at, and the public pages that take no id. The YAML is assembled from a root file plus one `frontend-links.yaml` per module, so the rows present depend on which modules exist. The schema therefore keeps the lists open.

## Key elements
- `linkTemplate`: `z.string().min(1)`, a non-empty path template.
- `frontendLinksSchema`: a `z.strictObject` (unknown keys are rejected) with three fields:
  - `links`: a record of string to `linkTemplate`, one path template per kind of link, under the frontend's `/<locale>/`.
  - `staffPages`: a record of string to `linkTemplate`, the staff screens a work-notice mail links to, also under `/<locale>/`.
  - `staticPages`: an array of strings, the public pages that take no id. An empty string means the home page.

## Relationships
- `src/infrastructure/http/frontend-link.ts` reads the rows. Its `ownLinkRows` function checks the rows that belong to the module doing the reading.
- The module configs (`src/modules/account/config.ts`, `src/modules/personal-tokens/config.ts`, `src/modules/users/config.ts`) and `src/modules/notes/sitemap.ts` are sibling modules that sit in the same graph neighborhood. Per the header, each module contributes its own `frontend-links.yaml` rows to the assembled file.
- `src/infrastructure/config/shared-rules/registry.ts` is a neighbor in `shared-rules`. The file itself doesn't show how the registry uses this schema.
- `tests/unit/infrastructure/http/frontend-link.test.ts` tests the frontend-link logic that consumes this data.

## Notes
- Because the `links` and `staffPages` keys are open (`z.record(z.string(), ...)`), this schema doesn't check which keys exist. The module that reads a row validates it.
- The file may only use relative imports (see `src/infrastructure/config/shared-rules/load.ts`).
