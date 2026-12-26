---
source: shared/rules/frontend-links.root.yaml
source_sha256: 51d8ed397b44f9a5d596920bf2010dfcef42d23ebbc4e656641138d76884782e
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:28:07.296108+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/frontend-links.root.yaml

## Purpose
Declares the root-level rows of the table of frontend paths that the backend puts in mail and sitemap links, under the paired frontend's `/<locale>/`. Each path must be a real route in the frontend. A path the router lacks would be a 404 in the reader's inbox. So the frontend also receives this file (`sync:frontend`), and its tests walk the router against it.

## Key elements
- `links: {}`: Empty here. Link rows are normally declared in a module's own `frontend-links.yaml`, by the module that owns the page or else the module that reads it. This file holds only the rows no single module owns. An env var still overrides each row under `links:`, and the env var names stay per backend.
- `staticPages`: Public pages that take no id, as paths under `/<locale>/`. It currently holds a single entry, `''`, which is the home page.
- `staffPages: {}`: Empty here. Staff screens that a work-notice mail points at, as paths under `/<locale>/`. `{id}` is filled in by the backend. These rows are declared by the module that owns the page, or else the module that sends the notice.

## Relationships
The graph lists no neighbors. The file's comments say the following:
- Modules declare the other rows in their own `frontend-links.yaml` files, and this file holds the rows no single module owns.
- The frontend gets a copy of this file through `sync:frontend`, and its router tests check it.
- The backend fills in `{token}` and `{id}`.

## Notes
- A token rides in the URL fragment (`#token=`). Browsers never send a fragment to a server (RFC 3986 section 3.5).
- `staffPages` is not env-overridable, because a staff screen is not a deployment's choice. `links` entries can be overridden by env var.
