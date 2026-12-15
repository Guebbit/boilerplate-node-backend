---
source: src/modules/account/tests/integration/cookie-hardening.test.ts
source_sha256: ee0509bfc7705bf2f51855030dd550c6e47f63576da1d63f5128bfc5caac2cfc
context_sha256: 348b674396d88ca7e04e47699f688c72c1d2b5e03ae53d925399e51ec7396f5d
generated_at: 2026-12-14T11:29:34.736694+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/cookie-hardening.test.ts

## Purpose
Integration tests that pin down the cookie-hardening behaviour of the account module. The refresh cookie must be `__Host-` prefixed, refresh must be a POST, and the three endpoints that a cookie alone authenticates (refresh, logout, SSE streams) must refuse a foreign `Origin`.

## Key elements
- `setupTestDb()` — called at module level to prepare the test database.
- `FRONTEND` — `https://app.example`, the single origin set as `NODE_CORS_ORIGIN` in a `beforeEach` via `setEnvironment`.
- `login()` — helper that creates a verified user, POSTs `/account/login` with `PLAIN_PASSWORD`, and returns `{ user, response, cookie }`. `cookie` is the `__Host-session` value as a `Cookie` header.
- `describe('the refresh cookie')` — asserts the `Set-Cookie` for `__Host-session` is `Secure`, `HttpOnly`, `Path=/` and has no `Domain`. It also asserts that no legacy `jwt` cookie is set.
- `describe('POST /account/refresh')`:
  - Returns 200 for the frontend origin and for no `Origin` header.
  - Returns 403 for `https://evil.example`. The session row count is unchanged and no row has `supersededAt` set, so nothing rotates.
  - A GET returns 405 with `Allow: OPTIONS, POST`.
- `describe('POST /account/logout')`:
  - Returns 204 for the frontend origin.
  - Returns 403 for a foreign origin, and session rows still exist, so nothing is revoked.
- `describe('the SSE streams…')` — an `it.each` over SSE paths (currently only `/observability/events`). It expects 403 for a foreign origin even with a valid cookie. Paths are included only when `isDeployed(module)` is true.

## Relationships
- `@tests/http` (`tests/support/http.ts`) — provides `api()`, the HTTP client used for every request.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) — provides `setupTestDb`.
- `@tests/environment` (`tests/support/environment.ts`) — provides `setEnvironment`, used to set `NODE_CORS_ORIGIN`.
- `@tests/cookies` (`tests/support/cookies.ts`) — provides `setCookie` and `cookieHeader`, which read `Set-Cookie` and build `Cookie` headers from responses.
- `@tests/paths` (`tests/support/paths.ts`) — provides `isDeployed`, which gates the SSE cases by module.
- `@modules/users/tests/factories` — provides `createUser` and `PLAIN_PASSWORD`.
- `../factories` (`src/modules/account/tests/factories.ts`) — provides `sessionRowsOf`, which reads a user's session rows from the DB.
- `tests/support/api.ts` and `tests/replicas/support/client.ts` are graph neighbors, but the file does not import them directly.

## Notes
- The SSE test checks that the origin is refused *before* the cookie is examined.
- The `refresh` success test chains the second request using the rotated cookie from the first response's `Set-Cookie`. It falls back to the original cookie if none is present.
- The 403 tests check state through DB session rows, not just the status code.
