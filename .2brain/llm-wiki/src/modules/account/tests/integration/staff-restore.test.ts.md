---
source: src/modules/account/tests/integration/staff-restore.test.ts
source_sha256: 280105e883f3c80e84897752ba714dde005b048448f97c1110447cd9e88a8e95
context_sha256: b86634a88f134f43dcdd33ca055e37ea96dd9ff5d8bcbfc5d0ecd5ac45475011
generated_at: 2026-12-14T11:36:51.134768+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/staff-restore.test.ts

## Purpose
HTTP-level integration test for `POST /users/{id}/restore`, where staff cancel a deletion that the account's owner scheduled. The `users` module clears the deletion schedule and emits an event. The `account` module reacts by dropping the restore link token and emailing the owner. The test runs both modules with the outbox relayed, because that event is the only link between them.

## Key elements
- `mockOutbox`: array that collects every mail the app queues (`to`, `template`, `data`), newest last.
- `jest.mock('@infrastructure/adapters/mailer')`: keeps the real module but replaces `enqueueEmail` with a function that pushes into `mockOutbox`.
- `setupTestDb()`: sets up the test database.
- `beforeEach`: registers `accountModule` and `usersModule`, and clears `mockOutbox`.
- `afterEach`: calls `resetDomainEvents()`.
- `scheduled(purgeAt, email?)`: helper that creates a verified user. The user was deleted a day ago by `'owner'`, has the given `purgeAt`, and has an `account-restore` token planted (default email `tess@example.com`).
- Tests:
  - **Restore as admin:** returns 200 and clears `deletedAt` and `purgeAt`. It removes all of the user's tokens and queues an `account.restored` mail to the owner with a non-empty `staffNote`.
  - **Listing as admin:** `GET /users?pageSize=50&deleted=include` shows `purgeAt`. It sets `actions.restore` to true inside the grace period and false once `purgeAt` has passed.
  - **Restore as `support`:** returns 403 and leaves the schedule untouched (`deletedBy` is still `'owner'`).

## Relationships
- `@kernel/registry` (`registerModules`) with `@modules/account/module` and `@modules/users/module`: wires up the two modules under test.
- `@kernel/events` (`resetDomainEvents`): clears event subscriptions between tests.
- `@kernel/outbox` (`settleOutboxNudges`): awaited after the restore request so the outbox event is relayed to `account` before assertions run.
- `@modules/users/tests/factories` (`createUser`, `userRepository`): creates users and reads the stored state back.
- `../factories` (account) (`plantToken`, `tokenTypesOf`): plants the restore token and inspects which tokens remain.
- `@tests/http` (`api`, `authenticateAs`, `authenticateAsRole`) and `@tests/setup-test-db`: provide the HTTP client, auth bearers and DB lifecycle. These are most likely the `tests/support/http.ts` and `tests/support/setup-test-db.ts` neighbors.

## Notes
- Mail assertions go through the mocked `enqueueEmail`, so no mail is actually sent.
- The restore endpoint is gated on the `delete:User` permission. The `support` role lacks it, and the admin has it.
- The `past` account in the listing test has `purgeAt` one second in the past, which is how it ends up outside the grace period.
