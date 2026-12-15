---
source: src/modules/users/tests/integration/session-epoch-lifecycle.test.ts
source_sha256: aae4603f5d5c711e95cc77196100a530de3fa6d9b35087c7f73e3b331107d992
context_sha256: 734e26721965df89d80837d7249af2b83abcd0b378d79bfb5a6b6ba0d0a3f9da
generated_at: 2026-12-14T12:29:46.545845+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/session-epoch-lifecycle.test.ts

## Purpose
HTTP-level integration test for the session epoch (ASVS V7.4.2). It checks that when an admin deactivates or soft-deletes an account, the tokens the account held stay dead after the account is reactivated or restored. Without the epoch, only the `active`/`deletedAt` gate blocked those tokens, so clearing either flag brought every old token back.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `PAST_THE_SECOND_MS` (1100) and `nextSecond()`: sleep past a whole second, because the epoch and a token's `auth_time` compare in whole seconds.
- `loginAs(email)`: posts to `/account/login` with `PLAIN_PASSWORD` and returns `Bearer <token>`.
- `statusWith(bearer)`: calls `GET /account` and returns the status code. It is 200 while the token is live and 401 once it is not.
- `describe('deactivating an account')`, with three tests:
  - A token held before deactivate and activate (`POST /users/:id/deactivate`, then `/activate`) returns 401 afterwards.
  - After reactivation, the owner can log in again and the new token returns 200.
  - An ordinary edit (`PUT /users/:id` with a new username) does not end sessions. The held token still returns 200.
- `describe('soft-deleting an account')`: a token held before `DELETE /users/:id` and `POST /users/:id/restore` returns 401 afterwards.

## Relationships
- `@tests/http` (`tests/support/http.ts`) supplies `api()` for requests and `authenticateAs('admin')` for the admin bearer.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`) supplies `setupTestDb()`.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`) supplies `createUser` (verified customer users) and `PLAIN_PASSWORD`.
- `tests/support/api.ts` and `src/modules/account/tests/unit/family-liveness.test.ts` are graph neighbors. This file does not import them directly, and its content shows no other interaction with them.

## Notes
- The tests sleep about 1.1 seconds, so they are slow by design.
- In the first and last tests, the sleep sits between login and the admin action, so the epoch is strictly later than the token's `auth_time`. In the second test, the sleep sits between reactivation and the new login, so the new token's `auth_time` is later than the epoch.
