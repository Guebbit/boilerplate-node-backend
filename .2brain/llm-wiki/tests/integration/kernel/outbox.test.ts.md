---
source: tests/integration/kernel/outbox.test.ts
source_sha256: fd272dc4afdf7c78a007531bd3676135570f46377437b6c053038576ef6a0036
context_sha256: 0835e97e2a94cca7c76679c807a9198faf48de2334c246a98cc16461472a9eb8
generated_at: 2026-12-14T13:11:27.931549+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox.test.ts

## Purpose
Integration tests for the transactional outbox (`@kernel/outbox`) running against a real replica-set Mongo. They check that an outbox row commits or aborts with the caller's transaction, that the relay delivers events at-least-once and in order per aggregate, that failing consumers are retried and then parked as dead, and that a relay which died mid-dispatch is recovered without losing the event. The file header links to `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: sets up the real test database for the suite.
- `EVENT` (`'note.published'`): a real contracted event, because the relay rejects names the `domain-events` contract doesn't declare. The test number `n` is carried in `userId`.
- `payload(n)`: builds the event payload.
- `subscribe(failWhen?)`: registers a domain-event consumer that records `{ n, eventId, aggregateId }` into `seen`. It throws `'consumer down'` when `failWhen(n)` is true.
- `deadCounted()`: sums the `outboxEventsDeadTotal` metric. The metric registry outlives a test, so cases compare the value before and after.
- `write(n, aggregateId)`: enqueues one event in its own committed `withTransaction`.
- `makeDue()`: sets `nextAttemptAt` to epoch and clears `lockedUntil` on pending rows, standing in for time passing.
- `beforeEach` / `afterAll`: reset domain events and call `markDomainEventsWired()`.
- `describe('enqueueOutboxEvent')`:
  - A rolled-back transaction leaves no row.
  - The row is invisible to a plain read until commit.
- `describe('relayOutbox')`:
  - Delivers once, with the row id as `eventId` and the aggregate id in the meta, and doesn't redeliver published rows.
  - Keeps write order within an aggregate.
  - A failing head holds back its own aggregate while other aggregates carry on.
  - Skips a row that was rescheduled between the heads read and the claim. The test wraps `outboxEventModel.aggregate` with `jest.spyOn` and `asStub`.
  - Reschedules a failed dispatch with backoff and parks it as `dead` after `NODE_OUTBOX_MAX_ATTEMPTS`.
  - Strips payload fields the contract doesn't know before consumers see them.
  - Retries and then parks unknown event names and payloads missing required fields, with no consumer running (`it.each`).
  - Announces a parked event once via `OUTBOX_EVENT_DEAD`, carrying `eventId`, `eventName` and `aggregateId`.
  - Increments the dead counter once per parked row.
  - A dead event doesn't block the aggregate behind it.

## Relationships
- `src/kernel/outbox.ts`: the code under test. It provides `enqueueOutboxEvent`, `relayOutbox`, `outboxEventModel` and `OUTBOX_EVENT_DEAD`. It also exports `announceInTransaction`, `announceWithin`, `nudgeOutbox`, `outboxCounts` and `settleOutboxNudges`, which are imported here.
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents`, `markDomainEventsWired` and the `DomainEventMeta` type, which the tests use to subscribe and to reset the registry.
- `src/infrastructure/runtime/database.ts`: supplies `withTransaction`, which the tests use to open the sessions that outbox writes join.
- `src/infrastructure/observability/metrics-outbox.ts`: supplies `outboxEventsDeadTotal`, which the tests read.
- `tests/support/setup-test-db.ts`, `tests/support/environment.ts` and `tests/support/stub.ts`: supply `setupTestDb`, `withEnvironmentOverrides` and `asStub`.

## Notes
- Several imports (`announceInTransaction`, `announceWithin`, `nudgeOutbox`, `outboxCounts`, `settleOutboxNudges`, `ClientSession`, `mongoose`) aren't used in the visible part of the file. The rest of the file, which isn't shown here, may use them.
- Retry and dead-letter cases set `NODE_OUTBOX_MAX_ATTEMPTS` through `withEnvironmentOverrides`, usually to `'2'`, or `'1'` where the first failure should park the row.
- Tests that need a second pass call `makeDue()` first, so they don't wait for real backoff.
