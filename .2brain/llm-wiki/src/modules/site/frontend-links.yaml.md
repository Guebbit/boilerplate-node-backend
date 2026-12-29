---
source: src/modules/site/frontend-links.yaml
source_sha256: f25d7eae0cdc8dfc2051064f0d73661d9272944f07868ee09bb9648bc5cca2a0
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T06:33:59.814761+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/frontend-links.yaml

## Purpose
A small YAML config for the `site` module. It declares named links that other modules can reference, and lists the static pages the site serves.

## Key elements
- `links.privacy`: maps the name `privacy` to the page path `privacy`. A comment says this is the privacy notice, `site`'s page, and that `users`' mails link to it.
- `staticPages`: a list of static page identifiers, `privacy` and `legal`.

## Relationships
The graph shows no dependency neighbors. The only cross-module reference is the comment saying `users`' mails link to the privacy page. The file doesn't show how that link is resolved or consumed.

## Notes
- `privacy` appears under both `links` and `staticPages`. `legal` has no entry under `links`.
- The file doesn't show which code reads it.
