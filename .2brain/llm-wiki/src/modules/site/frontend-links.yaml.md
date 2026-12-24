---
source: src/modules/site/frontend-links.yaml
source_sha256: f25d7eae0cdc8dfc2051064f0d73661d9272944f07868ee09bb9648bc5cca2a0
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:35:12.309719+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/frontend-links.yaml

## Purpose
A small YAML config for the `site` module's frontend. It declares named links to site pages and lists the static pages the module serves. A comment in the file says the privacy notice is `site`'s page and that `users`' mails link to it.

## Key elements
- `links` is a map of link names to page identifiers.
  - `privacy: privacy` maps the `privacy` link name to the `privacy` page.
- `staticPages` is a list of static page identifiers: `privacy` and `legal`.

## Relationships
The graph shows no dependencies. The only cross-module relationship comes from the file's comment: the `users` module's mails link to the privacy page, which `site` owns. The file doesn't show how that link is resolved or consumed.

## Notes
- `legal` is listed in `staticPages` but has no entry in `links`. Only `privacy` is exposed as a named link.
- The file doesn't show how these values are loaded or used.
