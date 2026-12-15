---
source: src/modules/users/tests/integration/erasure-announce.test.ts
source_sha256: 62b88ad36bfc5425371de7da630f45e93e9d29e8c45126b7ec75fdf17de700a0
context_sha256: 7cdf95c48a522836ec8e639ca8ee5b958969cc6a86faf1cf9dc599a3553700b0
generated_at: 2026-12-14T12:26:47.680827+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/erasure-announce.test.ts

## Purpose
Integration tests for the `user.erased` outbox event. They check that the event is written inside the erasure transaction on every hard-delete path and is absent when the erasure is abandoned or the delete is soft. They also check that the analytics provider is told to forget the erased user id. PostHog is never called. `forget` is spied on the resolved provider.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `erasedRows()`: returns the plain (lean) `outboxEventModel` rows named `user.erased`.
- `DAY_MS`: one day in milliseconds, used to place `purgeAt` before or after now.
- `scheduled(email, purgeAt)`: creates a user and schedules their own deletion through `accountUserService.scheduleOwnDeletion`.
- `afterEach`: restores mocks and calls `resetDomainEvents()`.
- Test cases in `describe('user.erased')`:
  - The admin hard delete (`userService.removeById(id, true, admin)`) writes exactly one row. The row has `aggregateId` and `payload.userId` set to the user id.
  - The scheduled purge (`eraseScheduledDeletion` with `systemCallerContext('User')`) writes exactly one row.
  - A lost purge claim writes no row. This is a `purgeAt` in the future. The call returns `false` and the user document still exists.
  - A soft delete (`removeById(id, false, ...)`) writes no row.
  - After a hard delete and `settleOutboxNudges()`, the provider's `forget` is called once with the user id.
  - If `forget` rejects, the outbox row stays `pending` with `attempts: 1`, so the erasure is retried. `removeById` still returns `success: true`.

## Relationships
- `@kernel/outbox`: provides `outboxEventModel`, which is queried for rows, and `settleOutboxNudges`, which waits for outbox delivery.
- `@kernel/events`: `markDomainEventsWired`, `onDomainEvent` and `resetDomainEvents` control the domain event bus in the tests.
- `src/modules/users/module.ts`: the default-exported users module is subscribed explicitly in the two analytics tests, and that subscription is what triggers `forget`.
- `@infrastructure/observability/analytics`: `resolveAnalyticsProvider()` supplies the provider whose `forget` is spied on.
- `@kernel/permissions`: `systemCallerContext` is the caller for the scheduled purge.
- `tests/support/callers` (`callerContextAs('admin')`) and `tests/support/setup-test-db`: shared test support.
- `src/modules/users/friends/account.ts` (`accountUserService`), `src/modules/users/services/index.ts` (`userService`) and `src/modules/users/model.ts` (`userModel`): the services and model under test.
- `src/modules/users/tests/factories.ts` (`createUser`): creates the users.

## Notes
- The two analytics tests call `markDomainEventsWired()` and `usersModule.subscribe()` explicitly. The other tests do not, so they only check the outbox rows.
- In the provider-failure test, an unrelated `onDomainEvent('user.erased', ...)` listener is registered. This shows the failure comes from the provider and not from the event bus.
