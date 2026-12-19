---
source: shared/rules/frontend-links.root.yaml
generated_at: 2026-12-19T06:10:30.232734+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/frontend-links.root.yaml

## Purpose
Declares the frontend route paths that the backend embeds in mail and sitemap links, under the paired frontend's `/<locale>/` prefix. It holds only the rows that no single module owns. Each path must be a real frontend route, because a path the router lacks becomes a 404 in the reader's inbox. For that reason the frontend gets this file too (`sync:frontend`), and its tests walk the router against it.

## Key elements
- `links: {}` – Empty here. It maps link names to frontend paths. `{token}` and `{id}` placeholders are filled in by the backend. An env var can still override each entry, and the env var names stay per backend.
- `staticPages` – Public pages that take no id, written as paths under `/<locale>/`. It currently holds one entry, `''`, which is the home page.
- `staffPages: {}` – Empty here. It maps the staff screens a work-notice mail points at, as paths under `/<locale>/`. `{id}` is filled in by the backend.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is the graph neighbor. The header says rows owned by a module are declared in that module's own `frontend-links.yaml`, and this root file holds the rest. The generated file is presumably where these sources are combined, but this file's content does not show how.

## Notes
- A token goes in the URL fragment (`#token=`), which a browser never sends to a server (RFC 3986 section 3.5).
- `staffPages` is not env-overridable, because a staff screen is not a deployment's choice. `links` entries are overridable.
- A row belongs in a module's own `frontend-links.yaml` if that module owns the page. If no module owns the page, the module that reads it declares the row. Only rows that no single module owns go in this root file.
