---
source: src/kernel/events.ts
source_sha256: 631fcb34548cf2304b595495dd782db3ddbc6129ebe6e36abf6cdffaaf6911bf
context_sha256: 51beb4c0dd101ddb6e41d53af97219e271b82851ca93001e4ae2682b094440bc
generated_at: 2026-12-14T08:08:07.660540+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/events.ts

## Purpose
In-process domain event bus: the sanctioned way two modules communicate when neither can import the other (the import graph must stay acyclic). A mutual relationship becomes a one-way import plus an event. It is explicitly not a broker: no durability, no retry, no replay.

## Key elements
- `DomainEventMap`, `DomainEventName` (type re-exports from `@types`): event name → payload map and the name union. They are generated from the `domain-events` section of the AsyncAPI spec (each emitting module's `asyncapi.domain-events.yaml`). New events are declared there, not in this file.
- `DomainEventMeta`: optional `eventId` (stable across redeliveries; the outbox row id) and `aggregateId`. Both are absent for a plain in-process emit.
- `onDomainEvent(name, handler)`: subscribes a handler, typed to that event's payload. Handlers are kept in subscription order. It is meant to be called from a module's `subscribe()` hook, not at import time.
- `emitDomainEvent(name, payload, meta = {})`: runs handlers sequentially, awaiting each one. A throwing handler is logged via `logger.error` and does not stop the later handlers or the emitter. It returns `true` if every handler resolved and `false` if any threw.
- `markDomainEventsWired()` / `domainEventsWired()`: set and read a process-level flag saying that module subscriptions have been registered.
- `resetDomainEvents()`: clears all handlers and the wired flag. It is a test seam.

## Relationships
- `src/infrastructure/adapters/logger.ts`: provides the `logger` used to record handler failures.
- `src/types/index.ts`: source of `DomainEventMap` and `DomainEventName`.
- `src/kernel/registry.ts`: `registerModules` calls `markDomainEventsWired()` after every `subscribe()` has run. `resolvePublicEvents` only learns event names at runtime, so it casts them to `DomainEventName` before calling `onDomainEvent`.
- `src/kernel/outbox.ts`: the relay emits with `meta` (`eventId`, `aggregateId`). It uses the boolean return to decide whether to redeliver a row. It reads `domainEventsWired()` so it does not dispatch in a process with no subscribers.
- `src/modules/notes/events.ts` and `src/modules/notes/module.ts`: the notes module's event side, which uses this bus.
- Tests: `tests/unit/kernel/events.test.ts`, `tests/integration/kernel/outbox.test.ts`, `tests/integration/kernel/outbox-payload-type.test.ts`, `tests/cross-cutting/module-subscriptions.test.ts` and `src/modules/notes/tests/integration/service.test.ts` exercise it.

## Notes
- Handler failure is deliberately non-fatal. A listener must not roll back an operation that has already been authorised. Emitters that need to know can check the boolean return.
- Handlers run in sequence, never concurrently, so two listeners on the same payload cannot race.
- Past-tense events (e.g. `note.published`) should be emitted only after the emitter's own write has landed.
- `resetDomainEvents` ships in production code, so nothing prevents application code from calling it and silently unsubscribing every module.
- The `wired` flag exists because the outbox would otherwise mark a row published when nothing was listening, losing the event. Only `registerModules` should set it.
- Handler state lives in module-level state, so it is per process.
