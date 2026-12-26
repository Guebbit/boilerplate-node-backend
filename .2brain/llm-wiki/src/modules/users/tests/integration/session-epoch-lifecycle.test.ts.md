---
source: src/modules/users/tests/integration/session-epoch-lifecycle.test.ts
source_sha256: 1b6b5d75eff524bc045748e47113f27f89749442174cfe2f1634cfffce1fee03
context_sha256: a210a4338726821e33104707d7086f0afb09288598b4dac65fe2e84b0d25e733
generated_at: 2026-12-25T00:38:28.487341+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/session-epoch-lifecycle.test.ts

## Purpose
Integration test, driven over HTTP, that checks the session-epoch behavior described in its module doc (ASVS V7.4.2). Deactivating or soft-deleting an account must keep the tokens it held dead after an unban or restore. Before the epoch, only the account's `active`/`deletedAt` gate kept old tokens out, so clearing either brought them back. Each test makes an admin request, then checks the old holder's next request.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `loginAs(email)`: posts to `/account/login` with `PLAIN_PASSWORD` and returns `Bearer <token>`.
- `statusWith(bearer)`: calls `GET /account` with that bearer and returns the HTTP status. 200 means the token is live and 401 means it is dead.
- `describe('deactivating an account')`, with three tests:
  - Tokens held before `/users/:id/deactivate` then `/activate` return 401 afterwards.
  - The owner can log in again after reactivation and the new token gets 200.
  - An ordinary `PUT /users/:id` edit (a username change) does not end sessions, so the held token still gets 200.
- `describe('soft-deleting an account')`: tokens held before `DELETE /users/:id` then `POST /users/:id/restore` return 401 afterwards.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()` for HTTP requests and `authenticateAs('admin')`, which supplies the admin bearer.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb()`.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`): provides `createUser` and `PLAIN_PASSWORD`. Test targets are verified `customer` users, and the password lets `loginAs` succeed.
- `tests/support/api.ts`: a graph neighbor, but this file doesn't import it directly. It is presumably reached through the `http` helper.

## Notes
- The tests never assert the admin calls' responses. They rely on the follow-up status checks to show that the state changed.
- The targets are created with `verifiedAt: new Date()`, which presumably lets them log in.
