---
source: src/modules/webhooks/domain/event-filter.ts
source_sha256: f4b89a7a931c9c817b9bec0114ed3cd6abced533b2c0341f8470dd20beb9f8be
context_sha256: 51cf3e6a36207b703da4d1538df72dba16ebc6bb2767f290112b33da5236b604
generated_at: 2026-12-14T12:36:17.617149+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/domain/event-filter.ts

## Purpose
Pure, I/O-free check for whether a published event matches a webhook subscription's event filter. The rule is deliberately minimal: exact membership, or the `'*'` wildcard to opt into everything. There is no glob or prefix matching, because the public event catalogue (`GET /webhooks/events`) is small and flat, so callers can list the events they want.

## Key elements
- `ALL_EVENTS` (`'*'`): wildcard that subscribes to every event in the catalogue, including events added later.
- `matchesEventFilter(eventType, filter)`: returns a boolean, which is positive if `filter` contains `ALL_EVENTS` or contains `eventType` exactly. `eventType` is the event being published (e.g. `order.paid`). `filter` is the subscription's own `eventTypes`, as a `readonly string[]`.

## Relationships
- Re-exported through `src/modules/webhooks/domain/index.ts`, the domain module's entry point.
- Used by the services `src/modules/webhooks/services/publish.ts` and `src/modules/webhooks/services/attempt.ts`, which depend on it (the file itself doesn't show how they call it).
- Covered by `src/modules/webhooks/tests/unit/event-filter.test.ts`.

## Notes
- Matching is case-sensitive and exact. `order.*` is not a pattern and matches nothing special.
- An empty filter matches nothing, since it contains neither `'*'` nor the event type.
- `'*'` only works as a list entry. A filter such as `['*']` matches everything, but no partial wildcard is supported.
