---
source: tests/unit/kernel/events.test.ts
source_sha256: 387194068cfa045c8f1c6be4184b2e5995dd6923d61b10f6b7693bcb2e55550c
context_sha256: e2fd9566c06e8f2b76b9bb781bb0b40438c7535602727372165536982b8114a2
generated_at: 2026-12-14T14:00:35.382952+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/events.test.ts

## Purpose
Unit tests for the kernel's domain event bus (`@kernel/events`). The file asserts the two properties that make the bus a safe substitute for a direct import. Handlers are awaited before the emitter continues. A failing handler does not break the emitting operation.

## Key elements
- **`EVENT` / `PAYLOAD`**: a real contracted event, `outbox.event_dead`, with the payload its contract asks for (`eventId`, `eventName`, `aggregateId`). It is used instead of a test-only event because the bus is typed by its contracts. It belongs to the kernel's outbox, so it exists even in a build with no module.
- **`jest.mock` of the logger**: replaces the `logger` export with `{ error: jest.fn() }` so error logging can be asserted.
- **`afterEach`**: calls `resetDomainEvents()` and `jest.clearAllMocks()`, so subscriptions and mock state don't leak between tests.
- **`describe('emitDomainEvent')`** covers these cases:
  - Delivers the payload to a subscriber. The handler is called with `(PAYLOAD, {})`.
  - Resolves only after an async handler finishes. The handler yields with `setImmediate`, and the test checks the order is `['handler', 'emitter']`.
  - Runs every subscriber even if one throws. The emit resolves to `false`, the second handler still runs, and the mocked logger's error function is called with a message containing the event name and `{ error: <Error> }`.
  - Does not reject when an async handler rejects. It resolves `false` and logs the rejection error (`message: 'async boom'`).
  - Resolves `true` when every handler resolves, with no error logged.
  - Resolves `true` when nothing subscribes (a no-op).
- **`describe('resetDomainEvents')`**: after a reset, a previously registered handler is not called on emit.

## Relationships
- **`src/kernel/events.ts`**: the module under test. The file imports `emitDomainEvent`, `onDomainEvent` and `resetDomainEvents` from it.
- **`src/infrastructure/adapters/logger.ts`**: its `logger` export is mocked in this test (via the `@infrastructure/adapters/logger` alias). The tests check that handler failures are reported through the mocked logger.

## Notes
- `emitDomainEvent` resolves to a boolean: `true` if all handlers settled cleanly (or none exist), `false` if any threw or rejected. It never rejects because of a handler. Per the comments, callers such as `orders` read the `false` to keep a refund marker standing.
- The ordering test is there because a fire-and-forget bus would pass every other test in the file. The comments tie it to the product delete path, which must empty the cart before the row disappears.
- Errors are logged under an `error` key so the logger can serialise them. The comment says production drops the stack.
- The file's header comment points to `docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not`.
