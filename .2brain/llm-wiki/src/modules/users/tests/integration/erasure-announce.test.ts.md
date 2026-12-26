---
source: src/modules/users/tests/integration/erasure-announce.test.ts
source_sha256: ef431bcc1c0bfba95022425411016a10db3a1d2f20ba8a8278c2b7f5fcd66247
context_sha256: 7cdf95c48a522836ec8e639ca8ee5b958969cc6a86faf1cf9dc599a3553700b0
generated_at: 2026-12-25T00:37:51.044059+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/erasure-announce.test.ts

## Purpose
Integration test suite for the `user.erased` outbox event. It checks that the event is written inside the erasure transaction on every hard-delete path, that it is absent when the erasure is abandoned or the delete is soft, and that the analytics provider is told to forget the erased user id. PostHog is never called. `forget` is spied on the resolved provider.

## Key elements
- `erasedRows()`: queries `outboxEventModel` for `user.erased` rows as plain objects.
- `DAY_MS`: one day in ms, used to put `purgeAt` before or after now.
- `scheduled(email, purgeAt)`: creates a user with `createUser`, then schedules their own deletion through `accountUserService.scheduleOwnDeletion`.
- `describe('user.erased')` cases:
  - Admin hard delete (`userService.removeById(id, true, admin)`) writes exactly one row. The row has `aggregateId` and `payload.userId` set to the user id.
  - Scheduled purge (`accountUserService.eraseScheduledDeletion` with a past `purgeAt`) writes exactly one row.
  - A lost purge claim (`purgeAt` in the future) returns `false`, writes no row, and leaves the user document in place.
  - A soft delete (`removeById(..., false, ...)`) writes no row.
  - With `markDomainEventsWired()` and the users module subscribed, a hard delete followed by `settleOutboxNudges()` calls `forget` exactly once, with the user id.
  - When `forget` rejects, `removeById` still succeeds. The outbox row stays `pending` with `attempts: 1`, so the erasure is retried. A no-op `user.erased` listener is registered to show the failure comes from the provider, not the bus.
- `afterEach`: calls `jest.restoreAllMocks()` and `resetDomainEvents()`.

## Relationships
- `tests/support/setup-test-db.ts` (`setupTestDb`): sets up the test database.
- `tests/support/callers.ts` (`callerContextAs`): supplies the admin caller context.
- `src/kernel/permissions.ts` (`systemCallerContext`): supplies the system caller for the scheduled purge.
- `src/kernel/outbox.ts` (`outboxEventModel`, `settleOutboxNudges`): used to read the persisted events and to wait for outbox delivery.
- `src/kernel/events.ts` (`markDomainEventsWired`, `onDomainEvent`, `resetDomainEvents`): used to enable and reset the event bus and to register the extra listener.
- `src/infrastructure/observability/analytics/index.ts` (`resolveAnalyticsProvider`): its `forget` method is spied on.
- `src/modules/users/tests/factories.ts` (`createUser`): creates test users.
- `src/modules/users/services/index.ts` (`userService`) and `src/modules/users/friends/account.ts` (`accountUserService`): the code under test for the erasure paths.
- `src/modules/users/model.ts` (`userModel`): used to confirm the user document still exists after a lost claim.
- `src/modules/users/module.ts` (default export `usersModule`): its `subscribe()` is called in the last two tests to register the module's event subscriptions.

## Notes
- The first four tests do not call `markDomainEventsWired()` or `usersModule.subscribe()`. They only check what is written to the outbox. Only the last two tests wire up the subscriber.
- `jest.restoreAllMocks()` and `resetDomainEvents()` in `afterEach` stop spies and listeners leaking between tests.
