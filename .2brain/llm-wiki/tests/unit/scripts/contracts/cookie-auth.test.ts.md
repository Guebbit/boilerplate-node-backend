---
source: tests/unit/scripts/contracts/cookie-auth.test.ts
source_sha256: fdfb1c854a681604a8ee945da7b7702695a6379ef22e63c1ddc5d929bdf86244
context_sha256: d8391e6f3c28a37aca55b2a81b26ebf7ec0577192cb2d0c527c3a80971be8bda
generated_at: 2026-12-14T09:21:09.829449+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/cookie-auth.test.ts

## Purpose
Unit tests for `withCookieAuth`, the post-bundle step that gives every bearer-secured OpenAPI operation a cookie alternative and adds an origin `403` response to unsafe-method operations. The step takes a parsed document and edits it in place.

## Key elements
- `DOCUMENT` — inline YAML fixture with one operation per case:
  - `GET /things` and `POST /things`: bearer only.
  - `DELETE /things`: bearer or API key, and declares its own `403`.
  - `POST /public`: empty `security`.
  - `GET /stream`: already cookie-only.
- `run()` — parses the fixture with `parseOpenApi`, applies `withCookieAuth`, and returns the edited document.
- `describe('withCookieAuth')` — five cases:
  - Appends `{ cookieAuth: [] }` as an extra alternative after `{ bearerAuth: [] }`.
  - Keeps existing alternatives, such as `apiKeyAuth`, and appends the cookie after them.
  - Adds a `403` response to unsafe methods (`post`) but not safe ones (`get`).
  - Never overwrites a `403` the operation already declares (`own refusal`).
  - Leaves public operations (`security: []`, no `403` added) and cookie-only operations unchanged.

## Relationships
- `scripts/contracts/cookie-auth.ts` — provides `withCookieAuth`, the function under test.
- `scripts/contracts/openapi-document.ts` — provides `parseOpenApi`, used to turn the YAML fixture into the document that `withCookieAuth` mutates.
