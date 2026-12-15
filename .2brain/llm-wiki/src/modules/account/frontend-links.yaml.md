---
source: src/modules/account/frontend-links.yaml
source_sha256: cb4e5f335a35aafac1a12fdd3e2118b50e878dd96069bc4e1ad0cbd706931536
context_sha256: 41c70801c7dba335ee7d310d270b05087b8a5dbc6e74b42e5928961067e8e853
generated_at: 2026-12-14T11:13:58.646676+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/frontend-links.yaml

## Purpose
Declares the frontend URL path templates for the account module's token-based and static pages. Each entry is a relative path, and `{token}` is a placeholder for the token to substitute. The file is the module's source for where each account flow lands in the frontend.

## Key elements
- `links` is a map of link name to path template:
  - `verify`: `verify-email/confirm#token={token}`
  - `reset`: `password-reset/confirm#token={token}`
  - `setup`: `account-setup#token={token}`. This is the first password of an account that staff created. It uses the same token and endpoint as a reset, but has its own page.
  - `restore`: `account-restore#token={token}`
  - `emailChange`: `email-change/confirm#token={token}`
  - `emailUndo`: `email-change/undo#token={token}`
  - `export`: `account-export`. It has no token.
  - `terms`: `terms`. It has no token.
- `staticPages` is a list that currently contains only `terms`.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is the neighboring file in the dependency graph. Its name suggests it is a generated, shared counterpart of this file. The content shown here doesn't say how the two are connected, so check that file and its generator before editing.

## Notes
- Tokens are placed in the URL fragment (`#token=...`), not in a query string or path segment.
- `terms` appears in both `links` and `staticPages`. Only `terms` is listed as a static page. `export` has no token either but isn't listed there.
- `setup` and `reset` share a token and endpoint but map to different pages.
