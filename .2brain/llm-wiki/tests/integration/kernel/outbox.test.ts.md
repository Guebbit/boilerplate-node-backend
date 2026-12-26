---
source: tests/integration/kernel/outbox.test.ts
source_sha256: 96476fd69e6f7cfa9f84d470454e0c379fa4b4a24eee075628b6dddc7b12feea
context_sha256: 0835e97e2a94cca7c76679c807a9198faf48de2334c246a98cc16461472a9eb8
generated_at: 2026-12-25T00:48:06.256131+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox.test.ts

## Purpose
Integration test suite for the transactional outbox in `@kernel/outbox`, run against a real replica-set Mongo. It checks that an outbox row commits or aborts with the caller's own transaction. It also checks that the relay delivers rows at-least-once and in order per aggregate, that failing consumers are retried and then parked as dead, and that a relay which died mid-dispatch is recovered without losing the event. The file's doc comment links to `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: provides the real database for the suite.
- `EVENT` / `payload(n)`: use the contracted event `note.published`, because the relay rejects names the `domain-events` contract doesn't declare. `n` travels in `userId`.
- `subscribe(failWhen?)`: registers an `onDomainEvent` consumer that pushes `{ n, eventId, aggregateId }` into the shared `seen` array. It throws `consumer down` for the `n` values that `failWhen` selects.
- `deadCounted()`: sums the `outboxEventsDeadTotal` metric. The registry outlives a test, so cases compare the value before and after.
- `write(n, aggregateId)`: enqueues one event in its own committed `withTransaction`.
- `makeDue()`: sets pending rows' `nextAttemptAt` to epoch and clears `lockedUntil`, which simulates the passage of time.
- `beforeEach`/`afterAll`: reset the domain-event registry and call `markDomainEventsWired()`.
- `describe('enqueueOutboxEvent')`:
  - A rolled-back transaction leaves no row.
  - The row is invisible to a plain read until the transaction commits.
- `describe('relayOutbox')` (visible cases):
  - Delivers a committed event once, using the row id as `eventId`, and then marks it `published` with `publishedAt` set.
  - Preserves write order within an aggregate.
  - Holds an aggregate behind its failing head while other aggregates continue.
  - Skips a row rescheduled between the heads read (`aggregate`) and the claim. The test spies on `outboxEventModel.aggregate` with `asStub`.
  - Reschedules failures with backoff and parks them `dead` after `NODE_OUTBOX_MAX_ATTEMPTS`.
  - Strips payload fields the contract doesn't know before consumers see them.
  - Retries and then parks rows with an undeclared event name, a missing required field, or a wrongly typed field. No consumer runs for these rows.
  - Announces a parked event once on `OUTBOX_EVENT_DEAD` with `{ eventId, eventName, aggregateId }`.
  - Counts each parked row once in `outboxEventsDeadTotal`.
  - Starts a case checking that a dead event doesn't block the aggregate behind it.

## Relationships
- `src/kernel/outbox.ts`: the code under test. The suite imports `enqueueOutboxEvent`, `relayOutbox`, `outboxEventModel`, `OUTBOX_EVENT_DEAD`, and also `announceInTransaction`, `announceWithin`, `nudgeOutbox`, `outboxCounts` and `settleOutboxNudges`. The visible portion doesn't exercise the last five.
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents`, `markDomainEventsWired` and the `DomainEventMeta` type used by the subscribers.
- `src/infrastructure/runtime/database.ts`: supplies `withTransaction`, which opens the sessions the outbox rows are written in.
- `src/infrastructure/observability/metrics-outbox.ts`: supplies `outboxEventsDeadTotal`, which the dead-row counter test reads.
- `tests/support/setup-test-db.ts`, `tests/support/environment.ts` and `tests/support/stub.ts`: supply `setupTestDb`, `withEnvironmentOverrides` (used to set `NODE_OUTBOX_MAX_ATTEMPTS`) and `asStub`.

## Notes
- Tests control timing by rewriting `nextAttemptAt` through `makeDue()`, not by sleeping.
- Tests that need a recovered consumer call `resetDomainEvents()` and `markDomainEventsWired()` again before resubscribing.
- `jest.restoreAllMocks()` runs after each `relayOutbox` test to undo the `aggregate` spy.
