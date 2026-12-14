---
source: src/modules/site/frontend-links.yaml
source_sha256: f25d7eae0cdc8dfc2051064f0d73661d9272944f07868ee09bb9648bc5cca2a0
context_sha256: 41c70801c7dba335ee7d310d270b05087b8a5dbc6e74b42e5928961067e8e853
generated_at: 2026-12-14T08:19:49.727992+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/frontend-links.yaml

## Purpose
Declares the frontend links and static pages owned by the `site` module. It exposes the site's privacy notice as a named link so other modules (notably `users`, whose mails link to it) can reference it, and lists the static pages the site serves.

## Key elements
- `links.privacy: privacy`: named link for the privacy notice, which is the `site` module's page. A comment in the file says `users`' mails link to it.
- `staticPages`: list of static page identifiers: `privacy` and `legal`.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is a neighbor in the dependency graph. Judging by its name, it is a generated, shared aggregate of frontend link declarations, and this file is a likely input to it. The file content doesn't show how the two are connected.

## Notes
- `privacy` appears both as a link and as a static page, while `legal` is a static page with no link entry.
- If `shared/rules/frontend-links.generated.yaml` is indeed built from this file, edit this file and not the generated one.
