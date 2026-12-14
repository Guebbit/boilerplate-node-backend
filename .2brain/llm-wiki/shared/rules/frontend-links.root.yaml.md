---
source: shared/rules/frontend-links.root.yaml
generated_at: 2026-12-14T07:33:09.957123+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/frontend-links.root.yaml

## Purpose
Declares the frontend link paths that no single module owns. The backend uses these paths when building links in mail and sitemaps, under the paired frontend's `/<locale>/` prefix. Each path is the frontend's own route. A path the router doesn't have would be a 404 in a reader's inbox, so the frontend also receives this file (`sync:frontend`) and its tests walk the router against it.

## Key elements
- `links: {}` – empty in this file. The root file holds no link rows here, and an env var can still override each row under `links:`. Env var names stay per backend.
- `staticPages` – public pages that take no id, as paths under `/<locale>/`. It currently contains one entry, `''`, which is the home page.
- `staffPages: {}` – staff screens that a work-notice mail points at. It is empty here. Paths may contain `{id}`, which the backend fills in. These are not env-overridable, because a staff screen is not a deployment's choice. Every row comes from the module that sends the notice.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is the graph neighbor. The header describes a model where each module declares its own rows in its own `frontend-links.yaml`, and this root file holds only the rows no single module owns. Presumably the generated file is the combined result, but this file's content doesn't show how it is produced.

## Notes
- `{token}` and `{id}` are placeholders the backend fills in. A token travels in the URL fragment (`#token=`), which a browser never sends to a server (RFC 3986 section 3.5).
- A row belongs to the module that owns its page, or else to the module that reads it. Only rows with no single owner belong in this file.
