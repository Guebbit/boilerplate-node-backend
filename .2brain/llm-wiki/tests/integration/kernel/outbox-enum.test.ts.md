---
source: tests/integration/kernel/outbox-enum.test.ts
source_sha256: 04ec337e60055c39dad25078ed8eab238646f9eea9b97425058332182e88394b
context_sha256: e79594a89f7000533713d8d44ca7c8e5e3d9e3e5d3113cae9387fe12710e8298
generated_at: 2026-12-14T13:11:15.464210+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox-enum.test.ts

## Purpose
Integration test that checks `relayOutbox` handles an outbox row whose payload has a value outside its enum the same way it handles any malformed row. The relay retries the row, then parks it as dead, and no consumer runs. It was split from `outbox.test.ts` because the notes module's events carry no enum, so this case needs an `account` event. The file is tagged `// requires-module: account`. It references `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `beforeEach`: calls `resetDomainEvents()` and `markDomainEventsWired()`, so each test starts with a clean, wired event registry.
- `afterAll`: calls `resetDomainEvents()` to clean up.
- Test `retries it, then parks it dead, and no consumer runs`:
  - Sets `NODE_OUTBOX_MAX_ATTEMPTS=2` through `withEnvironmentOverrides`.
  - Registers a consumer with `onDomainEvent('account.sessions_revoked', ...)` that records any fact it receives.
  - Creates an outbox row with `outboxEventModel.create`. The row has payload `{ userId: '1', reason: 'because' }`, `aggregateId: 'agg-1'`, and `nextAttemptAt` set to `new Date(0)`.
  - Runs `relayOutbox()` and expects `retried: 1, dead: 0`.
  - Resets the row's `nextAttemptAt` to `new Date(0)` and clears `lockedUntil` with `updateMany`.
  - Runs `relayOutbox()` again and expects `retried: 0, dead: 1`.
  - Expects the stored row to have `status: 'dead'` and `attempts: 2`, and the consumer's `seen` list to be empty.

## Relationships
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents` and `markDomainEventsWired`. The test uses them to register the consumer and control the event registry.
- `src/kernel/outbox.ts`: supplies `relayOutbox`, the code under test, and `outboxEventModel`, which the test uses to insert and inspect rows.
- `tests/support/environment.ts`: supplies `withEnvironmentOverrides`, which sets `NODE_OUTBOX_MAX_ATTEMPTS` for the test's duration.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`, the DB lifecycle setup. It is imported via the `@tests/setup-test-db` alias.

## Notes
- The payload's `reason: 'because'` is the out-of-enum value. The file doesn't show the enum definition, which lives with the `account.sessions_revoked` event.
- The test does not wait for the retry backoff. Between the two relay passes it manually resets `nextAttemptAt` and removes `lockedUntil`, so the row is due again immediately.
- With the max attempts set to 2, the first failure is counted as a retry and the second parks the row as dead.
