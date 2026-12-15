---
source: tests/contract/unknown-query-params.test.ts
source_sha256: c32d91f7b9955af11e613cad04ca7685d9f376e5069e5430811e6349e105c98e
context_sha256: 9b402de1c039e647f20747f3a8db7445b6e3cb5632806c74abcde2699532ad79
generated_at: 2026-12-14T12:51:49.210838+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/unknown-query-params.test.ts

## Purpose
A contract test asserting that an unknown query parameter on a list read is rejected with HTTP 422 rather than silently ignored. A dropped typo or stale filter name would return everything the caller may read, as if the filter had been applied. The motivating case is `?actorUserId=` on the audit read: it was documented but ignored until someone tried it.

## Key elements
- `describe('a stray query parameter on a list read')`: the single suite in the file.
- Test `refuses the documented-but-undeclared actorUserId filter on the audit read`:
  - Authenticates as `admin` with `authenticateAsRole('admin')`.
  - Sends `GET /audit?actorUserId=abc` with the bearer token in the `Authorization` header.
  - Expects status `422`.
- `setupTestDb()`: called at module level to prepare the test database.

## Relationships
- `@tests/contract`: imported for its side effects only. This is presumably the `tests/support/contract.ts` setup.
- `@tests/setup-test-db`: provides `setupTestDb()` (likely `tests/support/setup-test-db.ts`).
- `@tests/http`: provides `api()`, the HTTP test client, and `authenticateAsRole()`, which returns a `bearer` token. The `tests/support/http.ts` and `tests/support/api.ts` neighbors are presumably behind this alias.

## Notes
- This is a targeted regression test for one known case. The header comment says the sweep over every route with a query fixture lives in a separate `request-contract.test.ts`, so general coverage of unknown parameters on other routes is not here.
- The test checks only the status code, not the response body.
