---
source: tests/integration/kernel/outbox.test.ts
source_sha256: fd272dc4afdf7c78a007531bd3676135570f46377437b6c053038576ef6a0036
context_sha256: 6dc2ce23e2588d8135130cc09a849e392b64dd0514a96f2f0e0e4bf898ee64d2
generated_at: 2026-12-14T08:38:24.877357+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox.test.ts

## Purpose
Integration tests for the transactional outbox (`@kernel/outbox`) running against a real replica-set Mongo. They check that an outbox row commits or aborts with the caller's own transaction, that the relay delivers at-least-once and in order per aggregate, that failing consumers are retried and finally parked as dead, and that a relay that died mid-dispatch is recovered without losing the event. The file's doc comment points to `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: called at module level to provide the real database.
- `EVENT` (`'note.published'`): a real contracted event name, because the relay refuses names the `domain-events` contract doesn't declare. `payload(n)` encodes `n` in `userId`.
- `seen` and `subscribe(failWhen?)`: record every delivery (`n`, `eventId`, `aggregateId`) via `onDomainEvent`, and optionally throw `'consumer down'` for chosen `n`.
- `deadCounted()`: sums the `outboxEventsDeadTotal` metric. Tests compare before and after because the registry outlives a test.
- `write(n, aggregateId = 'agg-1')`: enqueues one event in its own committed `withTransaction`.
- `makeDue()`: sets every pending row's `nextAttemptAt` to epoch and unsets `lockedUntil`, which simulates time passing.
- `beforeEach` / `afterAll`: reset the domain-event registry and call `markDomainEventsWired()`, then reset again at the end.
- `describe('enqueueOutboxEvent')`:
  - a rolled-back transaction leaves no row;
  - the row is invisible to a plain read until commit.
- `describe('relayOutbox')`, with cases that:
  - deliver once, using the row `_id` as the stable `eventId` and marking the row `published` with `publishedAt`;
  - preserve write order within an aggregate;
  - hold an aggregate behind its failing head while other aggregates carry on;
  - skip a row rescheduled between the heads read (`outboxEventModel.aggregate`, spied on) and its claim;
  - back off failed dispatches and park them `dead` after `NODE_OUTBOX_MAX_ATTEMPTS`;
  - strip payload fields the contract doesn't know before consumers see them;
  - retry and then park rows with an undeclared event name or a payload missing a required field, with no consumer run (`it.each`);
  - announce a parked event once via `OUTBOX_EVENT_DEAD` with `eventId`, `eventName` and `aggregateId`;
  - increment the dead counter once per parked row;
  - not let a dead event block the aggregate behind it.

## Relationships
- `src/kernel/outbox.ts`: the unit under test. The tests use `enqueueOutboxEvent`, `relayOutbox`, `outboxEventModel`, `OUTBOX_EVENT_DEAD` and others it exports (`announceInTransaction`, `announceWithin`, `nudgeOutbox`, `outboxCounts`, `settleOutboxNudges`).
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents`, `markDomainEventsWired` and the `DomainEventMeta` type used by the subscribers.
- `src/infrastructure/runtime/database.ts`: `withTransaction` supplies the sessions passed to `enqueueOutboxEvent`.
- `src/infrastructure/observability/metrics-outbox.ts`: `outboxEventsDeadTotal` is read to verify the dead-row counter.
- `tests/support/setup-test-db.ts`, `tests/support/environment.ts`, `tests/support/stub.ts`: imported via `@tests/*` aliases for the DB lifecycle, `withEnvironmentOverrides` (sets `NODE_OUTBOX_MAX_ATTEMPTS`) and `asStub` (typing the `aggregate` spy).

## Notes
- Time is simulated by rewriting `nextAttemptAt` with `makeDue()`, not by fake timers.
- The reschedule-race test wraps `aggregate().exec` so that a row is pushed into the future after the heads read and before the claim.
- Tests that change `NODE_OUTBOX_MAX_ATTEMPTS` do so inside `withEnvironmentOverrides`. The `relayOutbox` suite restores mocks in `afterEach`.
