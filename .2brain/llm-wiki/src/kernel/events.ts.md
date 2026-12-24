---
source: src/kernel/events.ts
source_sha256: 631fcb34548cf2304b595495dd782db3ddbc6129ebe6e36abf6cdffaaf6911bf
context_sha256: 59bfce001217562e18f1a8eca7f769702ffec992675341dc652a951cfc80c5c2
generated_at: 2026-12-24T23:32:32.273631+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/events.ts

## Purpose
An in-process domain event bus. It lets two modules communicate when neither can import the other, which keeps the import graph acyclic (`no-circular` in `.dependency-cruiser.cjs`). It is not a broker: it has no durability, retry, or replay.

## Key elements
- `onDomainEvent(name, handler)` subscribes a handler to one event. The handler receives the payload (typed per event) and a `DomainEventMeta`, and may be async. Modules should call it from their `subscribe()` hook, not at import time.
- `emitDomainEvent(name, payload, meta = {})` runs the handlers for `name` **sequentially, awaiting each one**. It returns `true` if every handler resolved and `false` if at least one threw. A throwing handler is logged with `logger.error` and does not stop the remaining handlers or the emitter.
- `DomainEventMeta` has two optional fields, `eventId` and `aggregateId`. Both are absent on a plain emit. The outbox relay fills them in, with `eventId` stable across redeliveries so consumers can dedupe.
- `markDomainEventsWired()` and `domainEventsWired()` set and read a process-local `wired` flag. `registerModules` sets it after every module's `subscribe()` has run.
- `resetDomainEvents()` clears all handlers and resets `wired`. It exists as a test seam.
- Re-exports the `DomainEventMap` and `DomainEventName` types from `@types`. The types are generated from the `domain-events` section of the AsyncAPI spec (each emitting module's `asyncapi.domain-events.yaml`), so a new event is declared there, not in this file.

## Relationships
- `src/infrastructure/adapters/logger.ts`: `logger` records handler failures in `emitDomainEvent`.
- `src/types/index.ts`: supplies `DomainEventMap` and `DomainEventName`.
- `src/kernel/outbox.ts`: the relay calls `emitDomainEvent` with `meta`. It uses the boolean return to decide whether to redeliver a row. It also reads `domainEventsWired()`, because dispatching in a process with no subscribers would mark the row published and lose it.
- `src/kernel/registry.ts`: `registerModules` calls `markDomainEventsWired()`. `resolvePublicEvents` only learns event names at runtime, so it casts them to `DomainEventName` before calling `onDomainEvent`.
- `src/modules/notes/events.ts` and `src/modules/notes/module.ts`: the notes module is an example consumer or emitter of these events.
- Tests: `tests/unit/kernel/events.test.ts`, `tests/integration/kernel/outbox.test.ts`, `tests/cross-cutting/module-subscriptions.test.ts` and `src/modules/notes/tests/integration/service.test.ts` exercise the bus.

## Notes
- Handler state is module-level, so it is shared across the whole process.
- Past-tense events (for example `note.published`) should be emitted only after the emitter's own write has landed.
- Handler failures are swallowed from the emitter's point of view. Only the returned boolean reports them.
- `resetDomainEvents` ships in production code, so nothing stops application code from calling it and silently unsubscribing every module.
