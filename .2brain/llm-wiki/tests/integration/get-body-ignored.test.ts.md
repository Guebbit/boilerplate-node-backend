---
source: tests/integration/get-body-ignored.test.ts
source_sha256: b4193b4c3def2c2d1ac0bfdfe80f6504de23c1fc352b0643b1e98f63d837889d
context_sha256: a6a7af0b16cd49e3ef795a3f1a004e335a2959d0624998e1a89367993aac869b
generated_at: 2026-12-25T00:47:22.092493+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/get-body-ignored.test.ts

## Purpose
Integration test asserting that a request body sent on a GET is never read. A GET carrying a body must return the same response as the bare GET. The file's header comment cites RFC 9110 §9.3.1 and Zalando's guidance, and notes that the app's security layer skips the JSON parser for GET and HEAD. Because of that, no controller or cache key can see the body.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `HOSTILE_BODY`: `{ page: 'not-a-number', from: '2026-03-31', to: '2026-03-01' }`. The `search` surface would read this body first and refuse it with a 422.
- `describe('a GET body is ignored')` with an `it.each` over four URLs:
  - `/notes` (staff)
  - `/locales` (not staff)
  - `/users` (staff)
  - `/webhooks/subscriptions` (staff)
- Each case does the following:
  1. It authenticates as `admin` via `authenticateAs('admin')`.
  2. It sets the `Authorization` bearer header only when `staff` is true.
  3. It issues a bare GET and a GET with `.send(HOSTILE_BODY)`.
  4. It expects both to return 200, with identical response bodies.

## Relationships
- `tests/support/http.ts`: imported via the `@tests/http` alias. It supplies `api()`, the request builder, and `authenticateAs()`, which returns the bearer token.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb()`, which sets up the DB for the suite.
- `tests/support/api.ts`: not imported directly. It is a sibling support module and probably related to `api()`, but this file doesn't show that.

## Notes
- The bare request and the request with a body must return the same status and body.
- The `staff` flag marks endpoints that need an Authorization header. `/locales` is the only one called without credentials.
