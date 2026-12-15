---
source: tests/contract/cookie-auth.test.ts
source_sha256: c6a2c1e89062d6abab9566e1a6890919999a04ab5527e271c8add78c585d8349
context_sha256: 806482ef177418cb7f07f362a8fae9e165511388c97e3d1465b45d518afa9f1e
generated_at: 2026-12-14T12:49:36.980138+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/cookie-auth.test.ts

## Purpose
Contract test for the session cookie used as a credential. A `cookie`-mode browser carries no bearer token, so the declared `cookieAuth` alternative and the origin-checked `403` on unsafe methods are its only contract. Every other suite logs in with `transport: 'bearer'` and never exercises these paths. The file sets the session mode itself, so it runs in both contract lanes.

## Key elements
- `FRONTEND` — the single allowed frontend origin (`https://app.example`) for this file.
- `browserCookie()` — creates a verified user (`browser@example.com`), logs in via `POST /account/login` with no `transport` (as a browser would), and returns the `__Host-session=...` pair taken from `Set-Cookie`, ready to use as a `Cookie` header.
- `beforeEach` — calls `setEnvironment` with `NODE_SESSION_MODE: 'cookie'` and `NODE_CORS_ORIGIN: FRONTEND`.
- Test cases, under `a cookie-authenticated request`:
  - A read (`GET /account`) with the cookie returns 200.
  - A write (`PATCH /account`) with the cookie and `Origin: FRONTEND` returns 200.
  - The same write with `Origin: https://evil.example` returns the declared 403.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`) is imported for its side effects. It presumably enables validation of responses against the spec, and the test relies on that to check the contract.
- `@tests/http` (`tests/support/http.ts`) provides `api()`, the request client used for every call. `tests/support/api.ts` is a graph neighbor, and this file does not import it directly.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) provides `setupTestDb()`, which prepares the test database.
- `@tests/environment` (`tests/support/environment.ts`) provides `setEnvironment()`, used to switch the session mode and the CORS origin.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`) provides `createUser` and `PLAIN_PASSWORD`, used to seed the user and log in.

## Notes
- `browserCookie()` finds the cookie by the `__Host-session=` prefix and uses a non-null assertion. If login does not set that cookie, it fails with a TypeError rather than a clear assertion message.
- The login deliberately omits `transport`, so the server issues the session cookie instead of a bearer token.
- Each test calls `browserCookie()`, which creates the same email every time. This relies on the per-test database setup from `setupTestDb()` to avoid collisions.
