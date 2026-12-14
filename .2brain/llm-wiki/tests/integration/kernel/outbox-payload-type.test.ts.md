---
source: tests/integration/kernel/outbox-payload-type.test.ts
source_sha256: 174cabd3a339ff67f5c7b2c4992374f5ffadcafe945b2884e1a999d3fe7fd64b
context_sha256: e79594a89f7000533713d8d44ca7c8e5e3d9e3e5d3113cae9387fe12710e8298
generated_at: 2026-12-14T08:38:14.965751+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox-payload-type.test.ts

## Purpose
Integration test checking that `relayOutbox` refuses an outbox row whose payload has a field of the wrong type (`title: 42` instead of a string) in the same way it refuses any malformed row: it retries, then parks the row as dead, and no consumer ever runs. It was split out of `outbox.test.ts`, which covers the missing-field case. Together they cover the two ways the contract's schema rejects a payload. It references `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `beforeEach`: calls `resetDomainEvents()` then `markDomainEventsWired()`, so the domain-event registry starts clean and counts as wired.
- `afterAll`: calls `resetDomainEvents()` to clean up.
- Single test, `relayOutbox on a payload of the wrong type`, "retries it, then parks it dead, and no consumer runs":
  - Sets `NODE_OUTBOX_MAX_ATTEMPTS: '2'` through `withEnvironmentOverrides`.
  - Registers a `note.published` consumer through `onDomainEvent` that pushes into a `seen` array.
  - Inserts an `outboxEventModel` row with payload `{ noteId: 'n-1', userId: '1', title: 42 }`, `aggregateId: 'agg-1'`, and `nextAttemptAt` at epoch.
  - First `relayOutbox()` result matches `{ retried: 1, dead: 0 }`.
  - The test then resets the pending row (`nextAttemptAt` back to epoch, `lockedUntil` unset) so it is due again.
  - Second `relayOutbox()` result matches `{ retried: 0, dead: 1 }`.
  - The stored row has `status: 'dead'` and `attempts: 2`, and `seen` is empty.

## Relationships
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents` and `markDomainEventsWired`, used to register the consumer and control registry state.
- `src/kernel/outbox.ts`: supplies `relayOutbox` (the code under test) and `outboxEventModel` (used to seed and inspect rows).
- `tests/support/environment.ts`: provides `withEnvironmentOverrides`, imported through the `@tests/environment` alias.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`, imported through the `@tests/setup-test-db` alias.

## Notes
- The retry delay is bypassed by manually updating pending rows to `nextAttemptAt: new Date(0)` and clearing `lockedUntil` between relay passes, rather than waiting.
- With max attempts set to 2, the first failed attempt is reported as `retried` and the second as `dead`.
