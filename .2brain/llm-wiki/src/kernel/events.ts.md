---
source: src/kernel/events.ts
source_sha256: 631fcb34548cf2304b595495dd782db3ddbc6129ebe6e36abf6cdffaaf6911bf
context_sha256: a0f148b46df0ba360ee03ac0bcb55d15aaacd6345e3b60ad6feca0bbdda2d0c7
generated_at: 2026-12-14T11:03:36.278301+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/events.ts

## Purpose
In-process domain event bus: the sanctioned way two modules communicate when neither can import the other (the import graph must stay acyclic). The emitter and subscriber relationship points one way as an event rather than an import. It is explicitly not a broker: no durability, no retry, no replay.

## Key elements
- `DomainEventMap`, `DomainEventName` (type re-exports from `@types`): event name → payload map, and the name union. These are generated from the `domain-events` section of `asyncapi.yaml`. New events are declared there, never in this file.
- `DomainEventMeta`: optional `eventId` (the outbox row id, stable across redeliveries) and `aggregateId` (the ordering record). Both are absent for a plain in-process emit.
- `onDomainEvent(name, handler)`: subscribes a handler, which may be async. The handler is typed to that event's payload and receives `(payload, meta)`. Handlers are kept in subscription order.
- `emitDomainEvent(name, payload, meta = {})`: runs every handler sequentially, awaiting each one. It returns `true` if all handlers resolved and `false` if any threw.
- `markDomainEventsWired()` / `domainEventsWired()`: set and read a process-level flag saying that module subscriptions have been wired.
- `resetDomainEvents()`: clears all handlers and the wired flag. It is a test seam.

## Relationships
- `src/infrastructure/adapters/logger.ts`: `emitDomainEvent` logs handler failures through the logger it imports from here.
- `src/kernel/outbox.ts`: the outbox relay supplies `meta` (`eventId`, `aggregateId`). It uses the boolean return to decide whether to redeliver a row, and it checks `domainEventsWired()` so it doesn't mark a row published in a process with no subscribers.
- `src/kernel/registry.ts`: `registerModules` calls `markDomainEventsWired()` after every module's `subscribe()` has run. `resolvePublicEvents` casts runtime-learned names to `DomainEventName` before calling `onDomainEvent`.
- `src/modules/account/*`, `src/modules/notes/*`, `src/modules/api-keys/module.ts`: modules and their `events.ts` files use this bus to emit and subscribe. The integration tests exercise the behavior.

## Notes
- Subscribe from a module's `subscribe()` hook, not at import time. That way `src/modules.ts` decides which handlers are live.
- Handlers run sequentially, so listeners on one payload never race.
- A throwing handler is logged (as `{ error }`) and does not stop the remaining handlers or the emitter. It also doesn't roll back the emitter's operation. Only the return value reports the failure.
- Past-tense events (e.g. `note.published`) should be emitted only after the emitter's own write lands.
- `resetDomainEvents` ships in production code, so application code could call it and silently unsubscribe every module. Tests should use it to avoid handler accumulation across cases.
