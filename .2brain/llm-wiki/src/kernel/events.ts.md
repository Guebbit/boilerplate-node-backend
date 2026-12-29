---
source: src/kernel/events.ts
source_sha256: 631fcb34548cf2304b595495dd782db3ddbc6129ebe6e36abf6cdffaaf6911bf
context_sha256: 2aac6df7fc08e930b10532b201a16ee57cafbc7c592a25919e1148c25e36dca2
generated_at: 2026-12-29T06:13:47.712742+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/events.ts

## Purpose
In-process domain event bus. It lets two modules communicate when neither can import the other, so the import graph stays acyclic (`no-circular` in `.dependency-cruiser.cjs`). It is not a message broker: it has no durability, retry or replay.

## Key elements
- `DomainEventMap`, `DomainEventName` (type re-exports) — event name → payload map and the name union. They are generated from the `domain-events` section of `asyncapi.yaml`. New events are declared there, never in this file.
- `DomainEventMeta` — optional `eventId` (the outbox row id, stable across redeliveries) and `aggregateId` (the outbox row's ordering key). Both are absent for a plain in-process emit.
- `onDomainEvent(name, handler)` — subscribes a handler, which may be async. It receives the payload and a `DomainEventMeta`. Handlers are kept in subscription order.
- `emitDomainEvent(name, payload, meta = {})` — runs the handlers **sequentially, each awaited**. A throwing handler is logged through `logger.error` and doesn't stop the later handlers or the emitter. It resolves `true` if every handler resolved and `false` if any threw.
- `markDomainEventsWired()` / `domainEventsWired()` — set and read a process-level flag meaning "modules have subscribed in this process".
- `resetDomainEvents()` — clears all handlers and the wired flag. It is a test seam.

## Relationships
- `infrastructure/adapters/logger.ts` — used to log handler failures.
- `kernel/outbox.ts` — the outbox relay is the only caller that passes `meta`. It uses the boolean result of `emitDomainEvent` to decide whether to redeliver a row. It also reads `domainEventsWired()` so it doesn't dispatch where nothing is subscribed and then mark the row published.
- `kernel/registry.ts` — `registerModules` calls `markDomainEventsWired()` after every module's `subscribe()` has run. `resolvePublicEvents` casts runtime-learned names to `DomainEventName` before passing them to `onDomainEvent`.
- `modules/account/*` and `modules/api-keys/module.ts` — modules subscribe through `onDomainEvent` in their `subscribe()` hooks. `modules/account/events.ts` is the account module's own event declarations. The integration tests in the account and api-keys modules exercise the bus through these modules.

## Notes
- Subscribe from a module's `subscribe()` hook, not at import time. That way `src/modules.ts` decides which handlers are live.
- A failing handler never rolls back the emitter's operation. Callers that ignore the return value get fire-and-continue behaviour.
- Past-tense events are expected to fire only after the emitter's own write has landed.
- `resetDomainEvents` ships in production code. Nothing stops application code from calling it, which would silently unsubscribe every module.
- Only `registerModules` should call `markDomainEventsWired`.
- Related docs: `docs/understand/events-and-logging.md`.
