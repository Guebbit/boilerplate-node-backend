---
source: tests/unit/domain-primitives/lifecycle.test.ts
source_sha256: 5c1b40fe731d7dd0b0896e005024d4ebd8a910f8e71a4d4b57d1f87c255966e2
context_sha256: 96027702d890da8f002eb600481ceadb5196766caec147431f0f61588b3872c0
generated_at: 2026-12-14T13:36:57.056372+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/lifecycle.test.ts

## Purpose
Unit tests for `defineLifecycle`, the domain primitive that builds a status state machine from a table of events. The tests use a small made-up status set (`draft`, `live`, `gone`) so the primitive is verified independently of any real module.

## Key elements
- `STATUSES` / `Status`: the fake status set (`draft`, `live`, `gone`) and its derived union type.
- `table`: the lifecycle under test. The initial status is `draft`, and there are three events:
  - `publish`: draft → live, staff only.
  - `retire`: draft or live → gone, staff or system.
  - `revive`: gone → draft, with no actor restriction.
- `lifecycle`: the result of `defineLifecycle<Status, event names, 'staff' | 'system'>(STATUSES, table)`.
- `build(events, initial?)`: returns a thunk that builds a lifecycle from loose string types. It lets the tests assert that invalid tables throw.
- Test cases in `describe('defineLifecycle')`:
  - **Table lookups**: `initial`, `fromOf`, `toOf` and `allows` return what the table says.
  - **Listing**: `eventsFrom` and `reachableFrom` list results in table order.
  - **Actor narrowing**: when an event names actors, only those actors may take it. An event with no actors (`revive`) is open to anyone. `eventsFrom` takes an optional actor filter.
  - **Self-transitions**: `canTransition(s, s)` is false for every status. Only moves that some event allows return true (draft→live is true, live→draft is false).
  - **Validation errors**: construction throws on these cases:
    - an unknown `to` status: `unknown "nowhere"`
    - an unknown `from` status: `unknown "ghost"`
    - an unknown initial status: `unknown initial "ghost"`
    - an empty `from`: `has no from`
    - a `to` that is inside its own `from`: `lands inside its own from`

## Relationships
Imports `defineLifecycle` from `@domain-primitives/lifecycle`, which resolves to `src/domain-primitives/lifecycle.ts`. This is the only module under test. The file asserts that module's public behavior: the returned API and the construction-time validation messages.

## Notes
- The error assertions match message substrings, so changing the wording in the implementation will break these tests.
- The actor generic is optional. `build` uses only two type parameters, and `revive` shows the no-actors case.
