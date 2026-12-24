---
source: tests/integration/kernel/outbox.test.ts
source_sha256: 96476fd69e6f7cfa9f84d470454e0c379fa4b4a24eee075628b6dddc7b12feea
context_sha256: 6dc2ce23e2588d8135130cc09a849e392b64dd0514a96f2f0e0e4bf898ee64d2
generated_at: 2026-12-24T23:37:03.939722+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox.test.ts

## Purpose
Integration tests for the transactional outbox in `@kernel/outbox`, run against a real replica-set Mongo. They cover the outbox's guarantees. The row commits or aborts with the caller's own transaction. The relay delivers at-least-once and in order per aggregate. Failing consumers are retried with backoff and then parked as dead. Payloads are validated against the `domain-events` contract. The file's header comment points to `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: provides the database for the suite.
- `EVENT` (`'note.published'`): a real contracted event, because the relay refuses names the contract doesn't declare. `payload(n)` carries `n` in `userId`.
- `seen`: records each delivery (`n`, `eventId`, `aggregateId`). It is reset in `beforeEach`.
- `subscribe(failWhen?)`: registers an `onDomainEvent` consumer that records deliveries, and throws "consumer down" when `failWhen(n)` is true.
- `deadCounted()`: sums the `outboxEventsDeadTotal` metric. Tests compare before and after because the registry outlives a test.
- `write(n, aggregateId)`: enqueues an event in its own committed `withTransaction`.
- `makeDue()`: sets `nextAttemptAt` to epoch and clears `lockedUntil` on pending rows, which stands in for the passage of time.
- `describe('enqueueOutboxEvent')`: a rolled-back transaction leaves no row, and a plain read outside the session sees nothing until commit.
- `describe('relayOutbox')`:
  - Delivers once with the row `_id` as `eventId` and the aggregate id, then marks the row `published` with `publishedAt`.
  - Preserves write order within an aggregate.
  - Holds an aggregate behind its failing head while other aggregates proceed.
  - Skips a row rescheduled between the heads read and its claim. The test wraps `outboxEventModel.aggregate` via `jest.spyOn` and `asStub`.
  - Reschedules failures with backoff and parks them `dead` after `NODE_OUTBOX_MAX_ATTEMPTS`.
  - Strips fields the contract doesn't know before consumers see them.
  - Handles invalid rows (unknown event name, missing field, wrong type) by retrying, then parking them dead, with no consumer run (`it.each`).
  - Announces a parked event once via `OUTBOX_EVENT_DEAD` with its `eventId`, `eventName` and `aggregateId`.
  - Counts each parked row once in `outboxEventsDeadTotal`.
  - Checks that a dead event does not block the aggregate behind it. The visible part of that test starts with `NODE_OUTBOX_MAX_ATTEMPTS` set to 1 and a subscriber that fails for `n === 1`.

## Relationships
- `src/kernel/outbox.ts`: the code under test. Imports include `enqueueOutboxEvent`, `relayOutbox`, `outboxEventModel`, `OUTBOX_EVENT_DEAD`, `outboxCounts`, `announceInTransaction`, `announceWithin`, `nudgeOutbox` and `settleOutboxNudges`.
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents`, `markDomainEventsWired` and the `DomainEventMeta` type, used to register consumers and reset the registry between tests.
- `src/infrastructure/runtime/database.ts`: `withTransaction` supplies the session passed to `enqueueOutboxEvent`.
- `src/infrastructure/observability/metrics-outbox.ts`: `outboxEventsDeadTotal` is read to verify the dead-row counter.
- `tests/support/setup-test-db.ts`, `tests/support/environment.ts` and `tests/support/stub.ts`: provide `setupTestDb`, `withEnvironmentOverrides` and `asStub`, imported via the `@tests/...` aliases.

## Notes
- Each test resets the domain-event registry and calls `markDomainEventsWired()` in `beforeEach`. Tests that swap consumers mid-test repeat that pair.
- Retry and dead-letter tests use `withEnvironmentOverrides({ NODE_OUTBOX_MAX_ATTEMPTS: ... })` to cap attempts. They call `makeDue()` rather than waiting out the backoff.
- Metric assertions use deltas because the counter registry is not reset between tests.
