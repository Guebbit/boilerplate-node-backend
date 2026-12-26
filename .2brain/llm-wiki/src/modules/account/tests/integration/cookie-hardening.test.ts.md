---
source: src/modules/account/tests/integration/cookie-hardening.test.ts
source_sha256: ee0509bfc7705bf2f51855030dd550c6e47f63576da1d63f5128bfc5caac2cfc
context_sha256: 999d363864c555b3e27c373e331c565723eb8045a0420a4c5c1d51fa768cf134
generated_at: 2026-12-25T00:05:39.736746+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/cookie-hardening.test.ts

## Purpose
Integration tests for the account module's cookie and origin hardening. They check that the refresh cookie is `__Host-` prefixed, that refresh is POST-only, and that the three endpoints a cookie alone authenticates (refresh, logout, and the SSE streams) refuse a foreign `Origin` with a 403.

## Key elements
- `FRONTEND` is `https://app.example`. A `beforeEach` sets it as the only `NODE_CORS_ORIGIN` through `setEnvironment`.
- `login()` creates a verified user, posts to `/account/login` with `PLAIN_PASSWORD`, and returns `{ user, response, cookie }`. `cookie` is the `__Host-session` value formatted as a `Cookie` header.
- **`the refresh cookie`** checks the `Set-Cookie` header for `__Host-session`:
  - It must be `Secure`, `HttpOnly` and `Path=/`, with no `Domain`.
  - No legacy `jwt` cookie may be set.
- **`POST /account/refresh`** has three tests:
  - It returns 200 both for the frontend's origin and with no `Origin` header. The second request reuses the rotated cookie from the first response.
  - A foreign origin (`https://evil.example`) gets 403 even with a valid cookie. The test checks that the user's session row count is unchanged and that no row has `supersededAt` set.
  - `GET` returns 405 with `Allow: OPTIONS, POST`.
- **`POST /account/logout`** has two tests:
  - The frontend's origin gets 204.
  - A foreign origin gets 403, and the user's session rows still exist.
- **`the SSE streams…`** uses `it.each` over cookie-authenticated stream paths. Currently the only candidate is `observability` at `/observability/events`. A stream is tested only if `isDeployed(module)` is true. A foreign origin must get 403.

## Relationships
- `@tests/http` provides `api()`, the request client used for every call.
- `@tests/setup-test-db` provides `setupTestDb()`, which is called at module level.
- `@tests/environment` provides `setEnvironment`, used to set the CORS origin.
- `@tests/cookies` provides `setCookie` and `cookieHeader`, which read `Set-Cookie` headers and build `Cookie` headers.
- `@tests/paths` provides `isDeployed`, which gates the SSE cases by module.
- `src/modules/users/tests/factories.ts` provides `createUser` and `PLAIN_PASSWORD`.
- `src/modules/account/tests/factories.ts` provides `sessionRowsOf`, used to inspect session rows.
- The other graph neighbors (`held-requests.test.ts`, `tests/support/api.ts`, `tests/replicas/support/client.ts`) are not imported here.

## Notes
- The SSE test comes before cookie validation in the test's wording: a foreign origin must be rejected "before it looks at the cookie". It does not check the stream's behavior for allowed origins.
- The `.filter(...)` in the SSE `it.each` silently drops modules that aren't deployed. If none are deployed, no SSE test runs.
