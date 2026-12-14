---
source: tests/integration/get-body-ignored.test.ts
source_sha256: e5e06334b5d413466cc8fbab7ae9182389a7c99b22aaf9586201fd26c6b3a26b
context_sha256: 15734782a2660477def6808ea12388d4df4b92d6117c1194dac45ac552475d9a
generated_at: 2026-12-14T08:37:11.864798+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/get-body-ignored.test.ts

## Purpose
Integration test asserting that a request body sent on a GET is never read: the response is identical to the bare request's. It documents the server rule (per RFC 9110 §9.3.1 and Zalando's guidance) that `src/app/security.ts` skips the JSON parser for GET and HEAD, so no controller or cache key can see a body. It references `docs/understand/request-input.md#the-rules-behind-the-table`.

## Key elements
- `setupTestDb()` — called at module level to prepare the test database.
- `HOSTILE_BODY` — a payload (`page: 'not-a-number'`, `from` later than `to`) that the `search` surface would read first and refuse with 422.
- `describe('a GET body is ignored')` with an `it.each` over two URLs:
  - `/config` (no auth)
  - `/notes` (sends the admin bearer token)
  
  For each URL, the test sends a bare GET and a GET with `HOSTILE_BODY`. Both must return 200, and the two response bodies must be equal.

## Relationships
- `tests/support/http.ts` — supplies `api()` (the request client) and `authenticateAs('admin')` (returns a `bearer` token used as the `Authorization` header on `/notes`).
- `tests/support/setup-test-db.ts` — supplies `setupTestDb()`, which sets up the DB state for the test.

## Notes
- Both are imported through the `@tests/` path alias.
- A 200 on the body-carrying request, not merely equality with the bare one, is what proves the body was ignored. A parsed body would have produced a 422.
- Authentication is obtained for every case, but the header is only attached when `staff` is true.
