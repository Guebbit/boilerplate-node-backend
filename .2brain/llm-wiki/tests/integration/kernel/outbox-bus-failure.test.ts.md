---
source: tests/integration/kernel/outbox-bus-failure.test.ts
source_sha256: 848721f0ca5295df5a71f2a3de3615331d8c17a3042625bfbad5b1283f574bf6
context_sha256: 5fc02956b7b47d60ecbece76dbeb2934a007ef490b6d0cd6671a21b7dc3f3baa
generated_at: 2026-12-14T13:11:07.631555+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox-bus-failure.test.ts

## Purpose
Integration test for the outbox relay when the event bus itself rejects. `emitDomainEvent` never rejects on its own, so this test forces a rejection and checks that the outbox row keeps the failure reason in `lastError` instead of failing anonymously.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `jest.mock('@kernel/events', ...)`: a partial mock. It spreads the real module via `jest.requireActual`, so the rest of the kernel still loads. It replaces `emitDomainEvent` with a `jest.fn()` that rejects with `Error('bus broke')`, and makes `domainEventsWired` return `true`.
- Test `relayOutbox on a rejecting bus` → `records the rejection message in lastError and reschedules`:
  - Enqueues a `note.published` event inside `withTransaction`. The payload is `{ noteId, userId, title }` and the aggregate id is `agg-1`.
  - Runs `relayOutbox()` and expects the result to match `{ retried: 1 }`.
  - Reads the row with `outboxEventModel.findOne().lean()` and expects `status: 'pending'` and a `lastError` containing `bus broke`.

## Relationships
- `src/kernel/outbox.ts`: the code under test. It supplies `enqueueOutboxEvent`, `outboxEventModel` and `relayOutbox`.
- `src/infrastructure/runtime/database.ts`: supplies `withTransaction`, which provides the `session` passed to `enqueueOutboxEvent`.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb` (imported via the `@tests/setup-test-db` alias).
- `@kernel/events`: not a listed neighbor. It is mocked here, and `relayOutbox` is expected to call its `emitDomainEvent`.

## Notes
- Because the mock is declared at module scope, it applies to the whole file. This file therefore only covers the bus-failure case.
- The assertion that the row stays `pending` and is counted as `retried` is the test's definition of "reschedules".
