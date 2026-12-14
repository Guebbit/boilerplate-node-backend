---
source: tests/unit/domain-primitives/lifecycle.test.ts
source_sha256: 5c1b40fe731d7dd0b0896e005024d4ebd8a910f8e71a4d4b57d1f87c255966e2
context_sha256: 96027702d890da8f002eb600481ceadb5196766caec147431f0f61588b3872c0
generated_at: 2026-12-14T08:55:22.259359+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/lifecycle.test.ts

## Purpose
Unit tests for the `defineLifecycle` primitive from `@domain-primitives/lifecycle`. They use a small made-up status set (`draft`, `live`, `gone`) so the primitive is tested independently of any real module.

## Key elements
- `STATUSES` / `Status`: the fake status set (`draft`, `live`, `gone`) and its derived union type.
- `table`: the lifecycle table under test, with `initial: 'draft'` and three events:
  - `publish`: draft → live, staff only.
  - `retire`: draft or live → gone, staff or system.
  - `revive`: gone → draft, no actors listed.
- `lifecycle`: the result of `defineLifecycle<Status, event names, 'staff' | 'system'>(STATUSES, table)`.
- `build(events, initial?)`: returns a thunk that calls `defineLifecycle` with loose string types. The invalid-table tests use it with `toThrow`.
- Test cases in `describe('defineLifecycle')`:
  - **Table answers**: checks `initial`, `fromOf`, `toOf` and `allows`.
  - **Table order**: `eventsFrom` and `reachableFrom` return results in table order.
  - **Actor narrowing**: `allows` and `eventsFrom` filter by actor when an event names its actors. An event with no actors (`revive`) is open to anyone.
  - **No self-moves**: `canTransition(s, s)` is false for every status, and direction matters (`draft`→`live` is true, `live`→`draft` is false).
  - **Invalid tables**: construction throws on an unknown `to` or `from` status, an unknown `initial`, an empty `from`, and an event whose `to` is inside its own `from`.

## Relationships
Imports `defineLifecycle` from `src/domain-primitives/lifecycle.ts` (via the `@domain-primitives/lifecycle` alias). That is the only module under test. It also uses the returned API: `initial`, `fromOf`, `toOf`, `allows`, `eventsFrom`, `reachableFrom` and `canTransition`.

## Notes
- The error messages are asserted as substrings: `unknown "<status>"`, `unknown initial "<status>"`, `has no from` and `lands inside its own from`. Changing the wording in the source will break these tests.
- `describe`, `it` and `expect` are used without imports, so they come from global test config.
