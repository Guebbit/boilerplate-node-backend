---
source: src/modules/account/tests/integration/no-store-conditional.test.ts
source_sha256: 82f59acf978cce47941fe239152b147823b1e8e36dcbd52cb7282bc1ccbc8781
context_sha256: a6a7af0b16cd49e3ef795a3f1a004e335a2959d0624998e1a89367993aac869b
generated_at: 2026-12-14T11:32:32.627491+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/no-store-conditional.test.ts

## Purpose
Integration test verifying that a `no-store` response still honours conditional requests. Per RFC 9110 §13.1.2, `no-store` binds caches, not the origin, so `If-None-Match` must still be evaluated. The account router mounts the `noStore` middleware, which makes `GET /account/sessions` the probe endpoint.

## Key elements
- `setupTestDb()` is called at module level to prepare the test database.
- `describe('GET /account/sessions with its own tag')` holds a single test: "answers an empty 304 that keeps the ETag and no-store".
- The test flow:
  1. Authenticate as `'user'` via `authenticateAs` and take the `bearer` value.
  2. Send one warm-up `GET /account/sessions`.
  3. Send a second `GET` and capture its `etag` header.
  4. Send a third `GET` with `If-None-Match` set to that ETag.
- The assertions on the conditional response are:
  - status is `304`
  - body text is `''`
  - `etag` equals the earlier ETag
  - `cache-control` is exactly `no-store`

## Relationships
- `@tests/http` supplies `api()` (the request builder) and `authenticateAs()` (which returns the bearer token). The neighbor listed in the graph is `tests/support/http.ts`, and the `api` helper in `tests/support/api.ts` is presumably what it builds on.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) provides `setupTestDb()`, which sets up the DB state for the test.

## Notes
- The warm-up request is deliberate. The session's `lastUsedAt` is throttled, so the first read after sign-in may update the row, and the body and ETag with it. Without the warm-up, the ETag could change between reads and the 304 assertion would be flaky.
- The ETag used in the conditional request comes from the second (`first`) response, not the warm-up.
