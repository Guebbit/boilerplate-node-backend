---
source: tests/integration/stale-bearer-public-routes.test.ts
source_sha256: 67228fa1ddebdc497ebbbbbc262f864aef2f790d0e4e71c9792134cfc58d9901
context_sha256: b25898ed1ad7b6b6290f756801a50142f44fbb0b59665f0dffb63797dc1226b5
generated_at: 2026-12-14T13:17:37.588518+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/stale-bearer-public-routes.test.ts

## Purpose
Integration test that pins how a public (anyone-may-read) route treats a bearer token whose session no longer exists. Such a token is refused with 401 `invalid_token` (RFC 6750 §3.1), so the client can refresh and continue as the same person. The route must not silently serve the request as a guest. Requests with no token still work as guest reads. The idle-timeout reason for invalidation is covered separately in `account`'s own suite.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- Test suite `a revoked bearer on GET /locales/:locale`, with three cases:
  - **Revoked bearer:** authenticates as `'user'`, drops all of that user's sessions, then requests `/locales/en` with the old `Authorization` header. It expects status 401 and `www-authenticate: Bearer error="invalid_token"`.
  - **No bearer:** `GET /locales/en` returns 200 as a guest.
  - **Valid bearer:** `GET /locales/en` with a live bearer returns 200.

## Relationships
- `tests/support/http.ts` (imported as `@tests/http`): supplies `api()` for issuing requests and `authenticateAs()`, which returns `{ user, bearer }`.
- `tests/support/setup-test-db.ts` (imported as `@tests/setup-test-db`): supplies `setupTestDb`, which sets up the DB lifecycle for the suite.
- `src/modules/account/tests/factories.ts`: supplies `dropAllSessions(userId)`, which makes the bearer stale.
- `tests/support/api.ts`: a graph neighbor, but this file does not import it directly. It is presumably used through the HTTP helpers.

## Notes
- The test uses `/locales/en` as its example public route. The file's header describes the behavior as applying to public pages in general.
- The three cases together show the distinction: no token is a guest, a valid token is the person, and a stale token is an error.
