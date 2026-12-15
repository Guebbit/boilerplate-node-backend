---
source: src/modules/account/tests/integration/email-change-ttl.test.ts
source_sha256: a09bcd8d4baa5089bf2bccdb23628b529e81a729da89b46d8ce21ee91798df7d
context_sha256: 232a58ab4d79e2fcc2fd7f84c554f9a04a3a68574a4be6d7aa6c1e2fad1a5f3d
generated_at: 2026-12-14T11:30:17.421677+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/email-change-ttl.test.ts

## Purpose
An integration test that pins the lifetimes of the two tokens issued by an email change request. The confirmation link sent to the new address must last 24 hours. The undo link sent to the old address must last 7 days. The expected values are written as literal durations rather than imported constants. This means the test checks what the account page and the mail promise, not what the code happens to read.

## Key elements
- **`setupTestDb()`**: called at module level to prepare the test database.
- **`beforeEach`**: calls `setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' })` so mail goes to an outbox instead of being sent.
- **`HOUR_MS`**: one hour in milliseconds. The expected durations are built from it.
- **`describe('an email change request')`** has one test:
  - It authenticates as a `'user'` with `authenticateAs`.
  - It sends `POST /account/email-change` with `{ email: 'new@example.com' }` and the bearer token, and expects a 200.
  - It loads the user's token rows with `tokenRowsOf(user.id)`.
  - It computes each token's lifetime as `expiresAt - sentAt` through the local `lifetimeOf(type)` helper.
  - It asserts `email-change` is 24 × `HOUR_MS` and `email-change-undo` is 7 × 24 × `HOUR_MS`.

## Relationships
- `../factories` (`src/modules/account/tests/factories.ts`): provides `tokenRowsOf`, which reads the user's stored token rows.
- `@tests/http` (`tests/support/http.ts`): provides `api` (the HTTP client for requests) and `authenticateAs` (creates a user and a bearer credential).
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`, which handles database setup for the suite.
- `@tests/environment` (`tests/support/environment.ts`): provides `setEnvironment`, used to set the mail transport.
- `tests/support/api.ts` is listed as a graph neighbor. This file does not import it directly, so any link is indirect.

## Notes
- The lifetime is measured from the stored `sentAt` to `expiresAt`, not against the current time. The test therefore doesn't depend on wall-clock timing.
- If `lifetimeOf` finds no row of a given type, it returns `undefined`, so the `toBe` assertion fails.
