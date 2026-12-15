---
source: tests/unit/scripts/contracts/cookie-auth.test.ts
source_sha256: fdfb1c854a681604a8ee945da7b7702695a6379ef22e63c1ddc5d929bdf86244
context_sha256: d8391e6f3c28a37aca55b2a81b26ebf7ec0577192cb2d0c527c3a80971be8bda
generated_at: 2026-12-14T14:06:38.345749+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/cookie-auth.test.ts

## Purpose
Unit tests for `withCookieAuth`, the post-bundle step that edits a parsed OpenAPI document so every bearer-secured operation also accepts cookie auth, and so unsafe-method operations declare an origin `403` response.

## Key elements
- `DOCUMENT` — YAML fixture with five operations:
  - `get` on `/things` (bearer)
  - `post` on `/things` (bearer)
  - `delete` on `/things` (bearer or apiKey, with its own `403`)
  - `post` on `/public` (`security: []`)
  - `get` on `/stream` (cookie only)
- `run()` — parses the fixture with `parseOpenApi`, applies `withCookieAuth` in place, and returns the edited document.
- `describe('withCookieAuth')` — five cases:
  - A `{ cookieAuth: [] }` alternative is appended after the bearer on `get` `/things`.
  - Existing alternatives are preserved: the `delete` keeps bearer and apiKey, with cookie added last.
  - A `403` response is added on the unsafe `post` but not on the safe `get`.
  - A `403` the operation already declared (`own refusal`) is not overwritten.
  - A public operation (`security: []`, no `403` added) and a cookie-only operation (security unchanged) are left as they were.

## Relationships
- `scripts/contracts/cookie-auth.ts` — provides `withCookieAuth`, the unit under test.
- `scripts/contracts/openapi-document.ts` — provides `parseOpenApi`, used to turn the YAML fixture into the document object passed to the step.

## Notes
- `withCookieAuth` mutates the document it is given and the tests rely on that. `run()` ignores its return value and returns the original object.
- Each test calls `run()` and so re-parses a fresh fixture, so tests do not share state.
