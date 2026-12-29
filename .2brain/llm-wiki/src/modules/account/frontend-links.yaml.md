---
source: src/modules/account/frontend-links.yaml
source_sha256: cb4e5f335a35aafac1a12fdd3e2118b50e878dd96069bc4e1ad0cbd706931536
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T06:18:07.616337+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/frontend-links.yaml

## Purpose
Declares the frontend URL path templates for the account module's email-driven flows (verification, password reset, account setup/restore, email change, export, terms). It centralizes these paths so that links sent to users can be built from a single configuration source.

## Key elements
- `links`: map of link name to a path template. Token-bearing templates use a `{token}` placeholder in the URL fragment (`#token={token}`).
  - `verify`: `verify-email/confirm#token={token}`
  - `reset`: `password-reset/confirm#token={token}`
  - `setup`: `account-setup#token={token}`. This is the first password of an account created by staff. It uses the same token and endpoint as a reset but has its own page.
  - `restore`: `account-restore#token={token}`
  - `emailChange`: `email-change/confirm#token={token}`
  - `emailUndo`: `email-change/undo#token={token}`
  - `export`: `account-export` (no token)
  - `terms`: `terms` (no token)
- `staticPages`: list of links that are static pages. It currently holds only `terms`.

## Relationships
No graph neighbors are listed. The file only declares data. The code that reads it is not visible here.

## Notes
- Tokens go in the URL fragment (after `#`), not the query string.
- `export` and `terms` take no token. `terms` is also listed under `staticPages`, while `export` is not.
- `setup` and `reset` share a token and endpoint but map to different frontend pages.
