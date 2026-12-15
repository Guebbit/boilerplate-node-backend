---
source: tests/integration/cookie-json-forgery-logout.test.ts
source_sha256: 519380ab0a67a649057dafe520c6d1a471200057584bff7c991c9be2c035e9e2
context_sha256: 3004bd518e5200d87958e963c1eec85d9107b02b02c9e158e650925a76f3a245
generated_at: 2026-12-14T13:07:03.410557+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/cookie-json-forgery-logout.test.ts

## Purpose
Integration regression test showing that a forged `j:`-prefixed session cookie is treated as "no session" on a real route. `cookie-parser` turns `j:{...}` cookies into parsed JSON objects, so `<session cookie>=j:{"$ne":null}` would reach a controller as an object. Left unchecked, that object could flow into a Mongo filter or a string method and cause a 500. This test covers the end-to-end route case. The kernel cookie reader itself is covered separately in `cookie-json-forgery.test.ts`.

## Key elements
- `setupTestDb()`: called once at module level to prepare the test database.
- `describe('a j: cookie on a credential route')`: contains the single test.
- Test case: sends `POST /account/logout` with the `Cookie` header `${SESSION_COOKIE}=` followed by the URL-encoded `j:{"$ne":null}`. It expects status `204`.

## Relationships
- `@kernel/cookies` (`src/kernel/cookies.ts`): provides `SESSION_COOKIE`, the cookie name used for the forged header.
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client used to issue the request.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb()`.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- A 204 means the forged cookie was read as absent, so logout succeeds. A 500 would mean the parsed object leaked through.
- The cookie value is passed through `encodeURIComponent` so the JSON survives in the header.
