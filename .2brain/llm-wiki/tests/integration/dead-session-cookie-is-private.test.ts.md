---
source: tests/integration/dead-session-cookie-is-private.test.ts
source_sha256: 9983781ad1b272099a0a0dd5d5bd4193c47f9036392c005bc278f11e37063cf1
context_sha256: 8d973f661c998be06a710bacee9af606be876133f38bcc76df80e012b0f2ef37
generated_at: 2026-12-14T13:07:43.138982+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/dead-session-cookie-is-private.test.ts

## Purpose
Integration test for cookie session mode. It checks that a public cached read (`GET /locales/en`) is not answered as `public` when the request carries a dead session cookie. In that case `getAuth` clears the cookie with a `Set-Cookie` delete and continues as a guest. A shared cache could replay that clear to every visitor and log them out (RFC 9111 §7.3). A visitor with no cookie must still get the shared, cacheable answer.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `beforeEach`: sets `NODE_SESSION_MODE` to `cookie` through `setEnvironment`.
- `signedInWithCookie()`: creates a verified user and logs in through `POST /account/login` with `PLAIN_PASSWORD`. It finds the `__Host-session=` cookie in `Set-Cookie` and returns `{ user, cookie }`, where `cookie` is the `name=value` pair for a `Cookie` header. It throws if the login sets no session cookie.
- `GET /locales/en in cookie mode` tests:
  - After `dropAllSessions(user.id)`, a request with the stale cookie returns 200, a `Set-Cookie` that clears `__Host-session=`, and `Cache-Control: private, no-cache`.
  - A request with no cookie has no `Set-Cookie` and gets `Cache-Control: public, no-cache`.
- `Vary on a public read` tests:
  - In cookie mode, `Vary` contains `Cookie`.
  - After switching to `jwt` mode, `Vary` does not contain `Cookie`.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client used for all requests.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`.
- `@tests/environment` (`tests/support/environment.ts`): provides `setEnvironment`, which switches the session mode between `cookie` and `jwt`.
- `src/modules/users/tests/factories.ts`: provides `createUser` and `PLAIN_PASSWORD`.
- `src/modules/account/tests/factories.ts`: provides `dropAllSessions`, which invalidates a user's sessions server-side.
- `tests/support/api.ts` is listed as a neighbor, but this file does not import it directly.

## Notes
- The cookie name is `__Host-session`. The test asserts the clearing header by matching the substring `__Host-session=;`.
- The `jwt`-mode test overrides the environment set in `beforeEach`.
