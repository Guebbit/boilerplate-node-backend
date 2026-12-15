---
source: src/domain-primitives/lifecycle.ts
source_sha256: 29129755b4969bee0590daae565b0a06b2731cdcebc7834b3b72803732036da5
context_sha256: bd3a0bc2464d1e0bbdb51baaa67280b547218666794fab390739b610586d5593
generated_at: 2026-12-14T10:28:44.592989+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/lifecycle.ts

## Purpose
Models a module's lifecycle as a pure event table: each named event lists the statuses it may start from, the single status it lands on, and optionally which actors may trigger it. `defineLifecycle` validates the table and returns a set of query functions. The event-based shape maps one verb to one transition (cf. Solidus, Symfony Workflow, Google AIP-216). The table stays in TypeScript, and only the status enum and `actions` flags go into the contract.

## Key elements
- `LifecycleEvent<TStatus, TActor>`: one event, with `from` (non-empty list of statuses), `to` (never one of its own `from`), and optional `actors`.
- `LifecycleTable<TStatus, TEvent, TActor>`: the input, made of an `initial` status and an `events` record keyed by event name.
- `Lifecycle<TStatus, TEvent, TActor>`: the returned query interface:
  - `initial`: the starting status.
  - `allows(event, status, actor?)`: whether the event may be taken from the status, and by the actor if one is given.
  - `fromOf(event)` / `toOf(event)`: the event's source statuses and target status.
  - `eventsFrom(status, actor?)`: the events allowed from the status, in table order.
  - `reachableFrom(status, actor?)`: the target statuses one event away, deduplicated and in table order.
  - `canTransition(from, to, actor?)`: whether some event moves `from` to `to`.
- `defineLifecycle(statuses, table)`: builds a `Lifecycle` and throws an `Error` if:
  - the `initial` status is unknown;
  - an event has an empty `from`;
  - an event names an unknown status in `from` or `to`;
  - an event's `to` is inside its own `from`.

## Relationships
- `src/modules/notes/domain/lifecycle.ts` is the neighbor that would supply a concrete status list and event table for the notes module.
- `tests/unit/domain-primitives/lifecycle.test.ts` is the unit test for this module.

## Notes
- Actor checks are permissive. If the `actor` argument is omitted, or the event has no `actors`, the actor check passes. The doc comment says an absent `actors` means "the caller's keys decide".
- `canTransition(x, x)` is always false, because validation rejects any event whose `to` is in its `from`. A self-move can never be defined.
- Event names are the keys of `table.events`, so they are unique by construction. `Object.keys` is cast to `TEvent[]`.
- Event order follows the object key order, and `eventsFrom` and `reachableFrom` preserve it.
- `fromOf` returns the table's own `from` array, so callers should not mutate it.
- Validation runs once, when the lifecycle is defined. The query functions do not re-validate their inputs.
- `@see docs/understand/tactical-ddd.md#deciding-and-enforcing-stay-separate`.
