---
source: src/kernel/events.ts
source_sha256: 631fcb34548cf2304b595495dd782db3ddbc6129ebe6e36abf6cdffaaf6911bf
context_sha256: 3ed3cba264773f8de967fa6fa822a1903f0520f5cabc287926b48d6424f549a7
generated_at: 2026-12-24T23:48:17.524988+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/events.ts

## Purpose
An in-process domain event bus. It lets two modules communicate when neither can import the other, so the import graph stays acyclic and the dependency arrow points one way. It is not a broker: it has no durability, retry, or replay.

## Key elements
- `DomainEventMap`, `DomainEventName` (re-exported types): event name → payload map and the union of names. They are generated from `asyncapi.yaml` (each emitting module's `asyncapi.domain-events.yaml`). New events are declared there, not in this file.
- `DomainEventMeta`: optional `eventId` (the outbox row id, stable across redeliveries) and `aggregateId` (the record the event is ordered by). Both are absent for a plain emit.
- `onDomainEvent(name, handler)`: subscribes a handler, typed to that event's payload. Handlers are kept per name in subscription order. It should be called from a module's `subscribe()` hook, not at import time.
- `emitDomainEvent(name, payload, meta = {})`: runs the handlers one at a time, awaiting each. A throwing handler is logged and skipped, and the remaining handlers still run. It returns `true` if every handler resolved and `false` if any threw.
- `markDomainEventsWired()` / `domainEventsWired()`: set and read a process-wide flag that records whether modules have subscribed in this process.
- `resetDomainEvents()`: clears all handlers and the wired flag. It exists as a test seam.

## Relationships
- `src/infrastructure/adapters/logger.ts`: `emitDomainEvent` uses its `logger` to log handler failures.
- `src/kernel/outbox.ts`: the outbox relay is the only caller that passes `meta`. It uses the boolean return to decide whether to redeliver a row. It also reads `domainEventsWired()` so it doesn't dispatch in a process with no subscribers and mark the row published.
- `src/kernel/registry.ts`: `registerModules` calls `markDomainEventsWired()` after every module's `subscribe()` has run. `resolvePublicEvents` casts runtime-learned names to `DomainEventName` before calling `onDomainEvent`.
- `src/modules/account/module.ts` and `src/modules/api-keys/module.ts`: modules like these subscribe through `onDomainEvent` in their `subscribe()` hooks. `src/modules/account/events.ts` is the account module's event declarations.
- The account and api-keys integration tests (consent withdrawal, erasure ledger, purge deletions, session epoch, staff restore, api-keys, outcomes) are neighbors in the graph. They exercise the bus, and `resetDomainEvents` is the seam intended for them.
- `docs/understand/domain-layer.md` and `docs/understand/layers.md` are related documentation.

## Notes
- Handlers are awaited sequentially, so two listeners on the same payload never race. A handler failure never rolls back or blocks the emitter, and it is not rethrown. Callers that care must check the returned boolean.
- Emitters should fire past-tense events (e.g. `note.published`) only after their own write has landed.
- `resetDomainEvents` ships in production code. Nothing prevents application code from calling it, which would silently unsubscribe every module.
- Emit-time errors are logged as `{ error }` rather than the bare error, to avoid spreading its stack onto the log record.
