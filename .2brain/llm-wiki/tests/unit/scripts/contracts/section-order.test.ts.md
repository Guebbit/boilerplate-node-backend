---
source: tests/unit/scripts/contracts/section-order.test.ts
source_sha256: 088f53d5b17d09bf4bba326cc20bd995397585431c6c534aeec25504b3370957
context_sha256: d59765ef6a35e96603b4a12a3a8be322fa350a623fbfed1bcd21ef66773e48d3
generated_at: 2026-12-14T14:09:25.991683+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/section-order.test.ts

## Purpose
Unit tests for `orderSections` from `scripts/contracts/section-order`. They pin down how a preferred section ordering is reconciled with the set of sections that actually exist.

## Key elements
- `orderSections(preferred, existing)` is the function under test. The tests call it with `preferred = ['products', 'cart', 'users']`.
- Test cases, each checked with `toEqual`:
  - **Preferred order is kept.** `['users','products','cart']` becomes `['products','cart','users']`.
  - **Deleted sections are dropped.** A preferred section absent from the existing list is omitted: `['users','cart']` becomes `['cart','users']`.
  - **Unknown sections are appended alphabetically.** `['zeta','users','alpha']` becomes `['users','alpha','zeta']`. Sections not in the preference list come after the preferred ones, sorted.
  - **Empty input gives empty output.** `[]` becomes `[]`.

## Relationships
- Imports `orderSections` directly from `scripts/contracts/section-order.ts`, its only dependency. It is a test of that module's public behavior.

## Notes
- The tests use the global `describe`/`it`/`expect`, with no explicit imports. This implies a Jest-style runner with globals enabled.
- The result is based on the existing list. Preferred entries only filter and order it, and they never add entries.
