---
source: tests/integration/get-body-ignored.test.ts
source_sha256: a1be7f4313096b3c32cdd7487d52cb08a217da2b74857868186040b008b4101c
context_sha256: 15734782a2660477def6808ea12388d4df4b92d6117c1194dac45ac552475d9a
generated_at: 2026-12-24T23:36:54.039372+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/get-body-ignored.test.ts

## Purpose
Integration test asserting that a request body sent on a GET is never read. The response must match the bare request's. The file's header comment cites RFC 9110 §9.3.1 and says `src/app/security.ts` skips the JSON parser for GET and HEAD, so no controller or cache key can see a body. See `docs/understand/request-input.md#the-rules-behind-the-table`.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `HOSTILE_BODY`: a body of `{ page: 'not-a-number', from: '2026-03-31', to: '2026-03-01' }`. The `search` surface would read it before the query and refuse it with a 422.
- `describe('a GET body is ignored')`: contains one `it.each` case, currently only `['/notes', true]`. The boolean marks whether the URL needs staff authentication.
  - It authenticates as `admin` and sets the `Authorization` header only when the flag is true.
  - It sends `GET url` bare and again with `HOSTILE_BODY`.
  - It expects status 200 for both and `withBody.body` to equal `bare.body`.

## Relationships
- `tests/support/http.ts`: provides `api()`, the request builder, and `authenticateAs()`, which returns a `bearer` token. Both are imported via the `@tests/http` alias.
- `tests/support/setup-test-db.ts`: provides `setupTestDb()`, imported via the `@tests/setup-test-db` alias.

## Notes
- The `it.each` table has one row. More GET endpoints can be added as `[url, staff]` pairs.
- The test only covers the body being ignored. It does not test the parser-skipping code in `src/app/security.ts` directly.
