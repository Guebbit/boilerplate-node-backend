---
source: tests/integration/get-body-ignored.test.ts
source_sha256: 6616645e67ceef8ed9ccc007478e223176463957f3d1f72004b7ce5b36b94bbe
context_sha256: a6a7af0b16cd49e3ef795a3f1a004e335a2959d0624998e1a89367993aac869b
generated_at: 2026-12-14T13:09:03.462548+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/get-body-ignored.test.ts

## Purpose
Integration test asserting that a request body sent on a GET is never read: the response is identical to the bare request's. The file's header cites RFC 9110 §9.3.1 (content on a GET has no defined semantics) and Zalando's guideline that it "must be ignored on server side". It also states that the security layer skips the JSON parser for GET and HEAD, so no controller or cache key can see a body.

## Key elements
- `setupTestDb()` — called at module level to prepare the test database.
- `HOSTILE_BODY` — `{ page: 'not-a-number', from: '2026-03-31', to: '2026-03-01' }`. It is a body the `search` surface would read before the query and refuse with a 422.
- `describe('a GET body is ignored')` with an `it.each` over these URLs, each with a `staff` flag:
  - `/config` (no auth)
  - `/notes` (auth)
  - `/locales` (no auth)
  - `/users` (auth)
  - `/webhooks/subscriptions` (auth)
- Each case does the following:
  1. Authenticates as `admin` via `authenticateAs('admin')`.
  2. Sends the bare GET, with an `Authorization` bearer header only when `staff` is true.
  3. Sends the same GET with `HOSTILE_BODY`.
  4. Expects both statuses to be 200 and the two response bodies to be equal.

## Relationships
- `tests/support/http.ts` (imported as `@tests/http`) — supplies `api()` (the request builder) and `authenticateAs()` (returns a `bearer` token).
- `tests/support/setup-test-db.ts` (imported as `@tests/setup-test-db`) — supplies `setupTestDb()`.
- `tests/support/api.ts` — a graph neighbor, but this file does not import it directly.

## Notes
- `authenticateAs('admin')` runs on every case, including the unauthenticated routes (`/config`, `/locales`), where its token is simply not used.
- `.send()` on a GET is deliberate: the test checks that the body is discarded, not rejected.
