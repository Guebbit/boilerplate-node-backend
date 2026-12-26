---
source: tests/integration/kernel/outbox-enum.test.ts
source_sha256: e341baced3bc9a7017e1ff0d435de4192acf45a416096ba1c5bfe85860ecc2ea
context_sha256: e79594a89f7000533713d8d44ca7c8e5e3d9e3e5d3113cae9387fe12710e8298
generated_at: 2026-12-25T00:47:56.788376+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox-enum.test.ts

## Purpose
Integration test checking that the outbox relay treats a payload with a value outside its enum like any other malformed row. The relay retries the row, then parks it as `dead`, and no consumer runs. It was split from `outbox.test.ts` because the `notes` module's events carry no enum, so this case needs an `account` event. The file header marks it `requires-module: account`, and it points to `docs/understand/outbox.md#what-it-guarantees`.

## Key elements
- `setupTestDb()`: called at top level to prepare the test database.
- `beforeEach`: calls `resetDomainEvents()` and `markDomainEventsWired()` so each test starts with a clean, wired event registry.
- `afterAll`: calls `resetDomainEvents()` to clean up.
- The single test, `relayOutbox on a payload outside its enum`:
  - Sets `NODE_OUTBOX_MAX_ATTEMPTS` to `'2'` through `withEnvironmentOverrides`.
  - Registers an `onDomainEvent('account.sessions_revoked', …)` consumer that records facts in a `seen` array.
  - Inserts an `outboxEventModel` row with `reason: 'because'`, an invalid enum value. `nextAttemptAt` is `new Date(0)`, so the row is due immediately.
  - Runs `relayOutbox()` once and expects `retried: 1, dead: 0`.
  - Resets the row's `nextAttemptAt` to epoch and unsets `lockedUntil` on the `pending` rows. This makes the row eligible again without waiting for backoff.
  - Runs `relayOutbox()` again and expects `retried: 0, dead: 1`.
  - Expects the stored row to have `status: 'dead'` and `attempts: 2`, and `seen` to be empty.

## Relationships
- `src/kernel/events.ts`: supplies `onDomainEvent`, `resetDomainEvents` and `markDomainEventsWired`, which the test uses to register the consumer and control the event registry.
- `src/kernel/outbox.ts`: supplies `relayOutbox`, the code under test, and `outboxEventModel`, used to seed and inspect outbox rows.
- `tests/support/setup-test-db.ts`: provides `setupTestDb` (imported as `@tests/setup-test-db`).
- `tests/support/environment.ts`: provides `withEnvironmentOverrides` (imported as `@tests/environment`), used to cap max attempts.

## Notes
- The test manipulates `nextAttemptAt` and `lockedUntil` directly between relay passes, so it doesn't depend on real backoff timing.
- The max-attempts override of 2 is what makes the second pass park the row as `dead`.
