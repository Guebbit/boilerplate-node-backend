---
source: tests/unit/kernel/events.test.ts
source_sha256: 387194068cfa045c8f1c6be4184b2e5995dd6923d61b10f6b7693bcb2e55550c
context_sha256: e2fd9566c06e8f2b76b9bb781bb0b40438c7535602727372165536982b8114a2
generated_at: 2026-12-14T09:16:15.806547+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/events.test.ts

## Purpose
Unit tests for the kernel domain event bus (`emitDomainEvent`, `onDomainEvent`, `resetDomainEvents`). They pin the two properties that make the bus a safe substitute for direct imports. Handlers are awaited before the emitter continues, and a failing handler does not break the emitting operation.

## Key elements
- **`EVENT` / `PAYLOAD`**: a real contracted event, `'outbox.event_dead'`, with the payload its contract asks for. It is used because the bus is typed by the contract, and it belongs to the kernel's outbox, so it exists in a build with no module.
- **`afterEach`**: calls `resetDomainEvents()` and `jest.clearAllMocks()` so no state carries between tests.
- **`emitDomainEvent` tests**:
  - A subscriber receives the payload. The handler is called with `(PAYLOAD, {})`.
  - The emit resolves only after an async handler finishes. The test uses a `setImmediate` hop and checks that the order is `['handler', 'emitter']`.
  - Every subscriber runs even if an earlier one throws synchronously. The emit resolves to `false`, and `logger.error` is called with a message containing the event name and `{ error: <Error> }`.
  - An async handler that rejects does not make the emit reject. The emit resolves to `false`, and the rejection is logged under `error`.
  - The emit resolves to `true` when all handlers resolve, and `logger.error` is not called.
  - With no subscribers, the emit resolves to `true`.
- **`resetDomainEvents` test**: after a reset, a previously registered handler is not called.

## Relationships
- `src/kernel/events.ts`: the module under test. All three functions are imported from `@kernel/events`.
- `src/infrastructure/adapters/logger.ts`: its `logger` export is replaced with a mock exposing only `error`. Tests assert how handler failures are logged.

## Notes
- The boolean the emit resolves to is a "all handlers settled cleanly" signal. The comments say callers decide what `false` means. For example, `orders` uses it to keep a refund marker standing.
- The error is logged under an `error` key so the logger serialises it. The comment says production drops the stack.
- The ordering test exists because a fire-and-forget bus would pass every other test in the file. The comments tie it to the product delete path, which empties the cart before the row disappears.
- The mocked logger only provides `error`. Any other logger method called by the bus would be undefined under this mock.
- The file's header comment points to `docs/understand/events-and-logging.md#the-domain-event-bus-and-what-it-is-not`.
