---
source: src/modules/site/frontend-links.yaml
source_sha256: f25d7eae0cdc8dfc2051064f0d73661d9272944f07868ee09bb9648bc5cca2a0
context_sha256: ac5f1271228eda85c586ff402771742b49f0038ad25c4290f28e42c82e41fa42
generated_at: 2026-12-14T12:13:08.474844+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/frontend-links.yaml

## Purpose
Declarative YAML config for the `site` module's frontend. It lists the link targets that other modules can reference, and the static pages the site serves.

## Key elements
- `links.privacy`: maps the key `privacy` to the value `privacy`. The comment says this is the privacy notice, which is `site`'s page, and that `users`' mails link to it.
- `staticPages`: a list of two static pages, `privacy` and `legal`.

## Relationships
- `src/modules/users/module.ts`: a graph neighbor. The file's comment says `users`' mails link to the privacy notice, so `users` is the consumer of the `privacy` link. The YAML itself doesn't show how `module.ts` reads it.

## Notes
- `privacy` appears in both `links` and `staticPages`. The `links` entry provides the link key, and `staticPages` lists the page itself.
- `legal` is a static page with no entry under `links`.
