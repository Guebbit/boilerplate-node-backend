---
source: tests/integration/kernel/outbox-bus-failure.test.ts
source_sha256: 848721f0ca5295df5a71f2a3de3615331d8c17a3042625bfbad5b1283f574bf6
context_sha256: 5fc02956b7b47d60ecbece76dbeb2934a007ef490b6d0cd6671a21b7dc3f3baa
generated_at: 2026-12-14T08:38:08.353960+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/outbox-bus-failure.test.ts

## Purpose
Integration test for the outbox relay when the domain event bus itself rejects. It checks that `relayOutbox` stores the rejection reason in the row's `lastError` and leaves the row pending for retry, instead of recording an anonymous failure.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `jest.mock('@kernel/events', ...)`: a partial mock. It keeps the real module via `requireActual`, replaces `emitDomainEvent` with a mock that always rejects with `Error('bus broke')`, and makes `domainEventsWired` return `true`.
- `describe('relayOutbox on a rejecting bus')` has a single test, "records the rejection message in lastError and reschedules":
  - It enqueues a `note.published` event (payload `noteId`, `userId`, `title`; aggregate id `agg-1`) inside `withTransaction`.
  - It asserts that `relayOutbox()` returns an object matching `{ retried: 1 }`.
  - It asserts that the stored row (via `outboxEventModel.findOne().lean()`) has `status: 'pending'` and a `lastError` containing `'bus broke'`.

## Relationships
- `@kernel/outbox`: provides `enqueueOutboxEvent`, `relayOutbox` (the code under test) and `outboxEventModel` (used to read the row back).
- `@infrastructure/runtime/database`: provides `withTransaction`, which supplies the `session` passed to `enqueueOutboxEvent`.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`, which prepares the DB for the test.
- `@kernel/events`: not a listed neighbor, but it is mocked so the bus always fails.

## Notes
- The mock works because `emitDomainEvent` does not reject on its own, as the file's header comment explains. The test forces that failure.
- `domainEventsWired` is stubbed to `true`. This presumably lets the relay attempt delivery, but the file does not say so.
