---
source: tests/contract/unknown-query-params.test.ts
source_sha256: 99299e89f66641132dbbd2b2d5f7d337b75519e99bf8d9d11cea30fe793c6ea3
context_sha256: 5dcf1a4b1c0732691af0e24f2d27740c1bd042d5b6064928f296a51e5efd56a5
generated_at: 2026-12-14T08:25:29.553451+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/unknown-query-params.test.ts

## Purpose
Contract test asserting that an unknown query parameter on a list read is rejected with HTTP 422 rather than silently ignored. A dropped typo or stale filter name would return everything the caller may read, as if the filter had been honoured. The broader sweep over every route with a query fixture lives in `request-contract.test.ts`. This file holds a single targeted case.

## Key elements
- `describe('a stray query parameter on a list read')`: the test group.
- `it('refuses an undeclared actorUserId filter on the notes read')`: authenticates as `admin`, sends `GET /notes?actorUserId=abc` with the bearer token, and expects status `422`. `actorUserId` stands in for a filter name no notes read declares, as a stale client might still send it.
- `setupTestDb()`: called at module level to prepare the test database.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for side effects only, with no named bindings used. Presumably it registers shared contract-test setup.
- `@tests/http` (`tests/support/http.ts`): provides `api()`, which issues the request, and `authenticateAsRole('admin')`, which returns the `bearer` Authorization value.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb()`.

## Notes
- The test runs as `admin`, so a 422 cannot be explained by a permission failure. The request is authenticated and the only thing wrong with it is the unknown parameter.
