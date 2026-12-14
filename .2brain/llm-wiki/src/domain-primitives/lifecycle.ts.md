---
source: src/domain-primitives/lifecycle.ts
source_sha256: 29129755b4969bee0590daae565b0a06b2731cdcebc7834b3b72803732036da5
context_sha256: bd3a0bc2464d1e0bbdb51baaa67280b547218666794fab390739b610586d5593
generated_at: 2026-12-14T07:38:17.857414+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/lifecycle.ts

## Purpose
Defines a module's lifecycle as a pure event table: named events, each with the statuses it may start from (`from`), the single status it lands on (`to`), and optionally which actors may trigger it. `defineLifecycle` validates the table and returns a small set of query functions. The table stays TypeScript. Per the file's doc comment, only the status enum and the `actions` flags go into the contract. The event-based shape follows Solidus/Symfony Workflow and maps one-to-one onto AIP-216's one-verb-per-transition.

## Key elements
- `LifecycleEvent<TStatus, TActor>`: one event, with `from: readonly TStatus[]`, `to: TStatus` and optional `actors`. `to` must never be one of its own `from`. If `actors` is absent, the table does not restrict who may make the event (the caller's keys decide).
- `LifecycleTable<TStatus, TEvent, TActor>`: the input table, made of an `initial` status and an `events` record keyed by event name.
- `Lifecycle<TStatus, TEvent, TActor>`: the returned interface:
  - `initial`: the status every new thing starts at.
  - `allows(event, status, actor?)`: whether the event may be taken from the status.
  - `fromOf(event)`: the statuses the event may start from.
  - `toOf(event)`: the status the event lands on.
  - `eventsFrom(status, actor?)`: the events allowed from the status, in table order.
  - `reachableFrom(status, actor?)`: the distinct statuses one event can reach, in table order.
  - `canTransition(from, to, actor?)`: whether some event moves `from` to `to`.
- `defineLifecycle(statuses, table)`: builds a `Lifecycle` and throws an `Error` if:
  - `initial` or any status named in an event is not in `statuses`.
  - an event has an empty `from`.
  - an event's `to` is one of its own `from`.

## Relationships
- `src/modules/notes/domain/lifecycle.ts` is a neighbor in the graph. The `defineLifecycle` doc example for `statuses` refers to a `NoteStatus` enum, which suggests the notes domain is a consumer that builds its table with this primitive.
- `tests/unit/domain-primitives/lifecycle.test.ts` is the unit test for this module.

## Notes
- An actor of `undefined` means "anyone". An event with no `actors` list is open to any actor.
- Because `to` can never be in `from`, a self-move is never a transition. `canTransition(x, x)` is therefore always `false`.
- Event names are the keys of `table.events`, so they are unique by construction. The code casts `Object.keys` to `TEvent[]` for typing.
- `TActor` defaults to `never`, so a lifecycle without actors needs no actor type.
- The file only answers "may this happen?". Per the `@see` link to `docs/understand/tactical-ddd.md#deciding-and-enforcing-stay-separate`, deciding and enforcing are separate concerns. This module holds no state and performs no transitions itself.
