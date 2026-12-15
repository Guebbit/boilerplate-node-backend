---
source: src/modules/observability/tests/integration/events-auth.test.ts
source_sha256: d9241afcf9dc489c11d68c0ec10bf1623078954779921108d674c1f979922f6a
context_sha256: 63701913fafb9b5458eb6ed444291ba51642b8b54968c3d5464cbd9ebc83f61b
generated_at: 2026-12-14T12:11:51.201371+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/tests/integration/events-auth.test.ts

## Purpose
Integration tests for the session-cookie authentication of the `GET /observability/events` SSE stream. `EventSource` cannot set request headers, so the stream authenticates with the `__Host-session` cookie. The file covers cases beyond the contract tests: forged cookies, revoked sessions, and an open stream's periodic recheck surviving a refresh rotation.

## Key elements
- `setupTestDb()` — called at module level to provision the test database.
- `signIn(role)` — creates an admin or plain user, logs in through the real route with `loginCompleting`, and returns `{ user, cookie }`. The cookie is the `__Host-session=` entry from `Set-Cookie`.
- `describe('GET /observability/events')`
  - Refuses a forged cookie with 401.
  - Refuses a validly-signed token whose session was revoked with `dropAllSessions`, also with 401. Signature alone is not enough, because the token must still be a live session row.
- `describe('the recheck of an open stream')`
  - Sets `NODE_CORS_ORIGIN` to `https://app.example` in `beforeEach`.
  - `connect(cookie)` mounts a small Express app with `cookieParser` and `requirePermissionViaCookie('read', 'ObservabilitySnapshot')`. It returns the admitted request, which stands in for the open stream's request.
  - "stays open across a refresh rotation" — calls `POST /account/refresh` with the cookie and `Origin`, then expects `stillHoldsRuleViaCookie` to resolve `true` for the original request.
  - "closes once its session family is revoked" — calls `dropAllSessions`, then expects `stillHoldsRuleViaCookie` to resolve `false`.

## Relationships
- `@kernel/middlewares/authorizations` (`src/kernel/middlewares/authorizations.ts`) — provides the guard and the recheck function under test: `requirePermissionViaCookie` and `stillHoldsRuleViaCookie`.
- `@modules/users/tests/factories` — provides `createUser`, `createAdminUser` and `PLAIN_PASSWORD` for seeding and logging in.
- `@modules/account/tests/factories` — provides `dropAllSessions`, which revokes sessions directly at the source.
- `@tests/http` (`tests/support/http.ts`) — provides `api()` for the real app and `loginCompleting`. The `@tests/http` alias resolving to this file and `api` coming from `tests/support/api.ts` are not confirmed by the file itself.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) — provides `setupTestDb`.
- `@tests/environment` (`tests/support/environment.ts`) — provides `setEnvironment`, which sets the CORS origin.

## Notes
- Sessions are revoked with `dropAllSessions` rather than `DELETE /account/sessions`, because that endpoint needs a bearer token these tests don't have.
- The recheck tests call `stillHoldsRuleViaCookie` directly on the captured request. They do not wait for the 30-second timer, and no real SSE connection is opened.
- The refresh test uses the original cookie. The point is that the recheck follows the session family, not the superseded token value.
