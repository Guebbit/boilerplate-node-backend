---
source: shared/rules/frontend-links.root.yaml
generated_at: 2026-12-19T04:37:13.219544+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/frontend-links.root.yaml

## Purpose
Declares the frontend paths the backend embeds in mail and sitemap links, relative to the paired frontend's `/<locale>/`. Each path must be a real frontend route, since a missing route becomes a 404 in a reader's inbox. For that reason the file is also synced to the frontend (`sync:frontend`), whose tests walk the router against it. This file holds only the rows that no single module owns.

## Key elements
- `links: {}`: the path table for mail and sitemap links. It is empty here. Paths use `{token}` and `{id}` placeholders, which the backend fills in. An env var can still override each entry under `links:`, and the env var names stay per backend.
- `staticPages`: public pages that take no id, as paths under `/<locale>/`. It currently holds one entry, `''`, which is the home page.
- `staffPages: {}`: staff screens that a work-notice mail points at, as paths under `/<locale>/`. `{id}` is filled in by the backend. It is empty here. These paths cannot be overridden by env var, because a staff screen is not a deployment's choice.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is the related file in the graph. The header comment says rows are declared either in this root file or in per-module `frontend-links.yaml` files, so this file is the root source for the rows no single module owns. Based on its name, the generated file is the combined output, but the content shown here does not state how it is built.

## Notes
- Tokens travel in the URL fragment (`#token=`). Browsers never send the fragment to a server (RFC 3986 section 3.5).
- A row belongs in the module that owns its page. Otherwise it belongs in the module that reads it, or, for `staffPages`, the module that sends the notice. It goes in this root file only when no single module fits.
