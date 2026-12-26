---
source: shared/rules/frontend-links.root.yaml
source_sha256: 51d8ed397b44f9a5d596920bf2010dfcef42d23ebbc4e656641138d76884782e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:38:48.409355+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/frontend-links.root.yaml

## Purpose
Declares the root-level rows of the frontend path table that the backend uses when building links in mail and sitemaps. Every path is a route in the paired frontend, placed under its `/<locale>/` prefix. The file exists so the backend and frontend share one list of paths. A path the frontend router doesn't have would be a 404 in a reader's inbox, so the frontend receives this file too (`sync:frontend`) and its tests walk the router against it.

## Key elements
- `links: {}`: the table of link paths, empty in this file. Each can still be overridden by an env var under `links:`, and the env var names stay per backend.
- `staticPages`: public pages that take no id, written as paths under `/<locale>/`. It currently holds one entry, `''`, which is the home page.
- `staffPages: {}`: staff screens that a work-notice mail points at, as paths under `/<locale>/`. It is empty here. `{id}` is filled in by the backend. These paths are not env-overridable, because a staff screen is not a deployment's choice.

## Relationships
The graph lists no neighbors. The header comments describe these links to other files:
- Each module declares the rows it owns in its own module-level file, which the comments name `frontend-links.yaml`. If no module owns a page, the module that reads or sends it declares the row.
- This root file holds only the rows that no single module owns.
- The paired frontend gets this file via `sync:frontend`, and its router tests check against it.

## Notes
- `{token}` and `{id}` are placeholders that the backend fills in.
- A token goes in the URL fragment (`#token=`). Browsers never send the fragment to a server (RFC 3986 section 3.5).
- As written, `links` and `staffPages` are empty and only the home page is listed. Real rows come from the per-module files.
