---
source: shared/rules/frontend-links.root.yaml
source_sha256: ae2bcc882fa985244578ecd31f922a20ed3c0e7846e2b36526f410f2ea5209fa
context_sha256: 41c70801c7dba335ee7d310d270b05087b8a5dbc6e74b42e5928961067e8e853
generated_at: 2026-12-14T10:22:57.358358+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/frontend-links.root.yaml

## Purpose
Declares the frontend link paths that the backend places in mail and sitemap links, under the paired frontend's `/<locale>/` prefix. Each path is the frontend's own route, so a path the router lacks would be a 404 in a reader's inbox. This file holds the rows that no single module owns. Module-owned rows are declared in each module's own `frontend-links.yaml`.

## Key elements
- `links: {}`: the link-path rows. It is empty here, and an env var can still override each row under `links:`. The env var names stay per backend. `{token}` and `{id}` are placeholders the backend fills in.
- `staticPages`: public pages that take no id, as paths under `/<locale>/`. It currently holds one entry, `''`, which is the home page.
- `staffPages`: staff screens that a work-notice mail points at, as paths under `/<locale>/`. `{id}` is filled in by the backend. It is empty here. Every row comes from the module that sends the notice.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is the neighboring generated file. The exact mechanism by which it relates to this file is not shown here.
- The frontend also receives this file through `sync:frontend`. Its tests walk the router against it to confirm every declared path exists.

## Notes
- Tokens travel in the URL fragment (`#token=`). Browsers never send the fragment to a server (RFC 3986 section 3.5).
- `staffPages` is deliberately not env-overridable, because a staff screen is not a deployment's choice. `links` entries are overridable.
