---
source: tests/unit/domain-primitives/money-min.test.ts
source_sha256: 5bfca827be1dd37ee97d5fdb6f3dd862d483203dc3d6c7f15e4044334a4314c8
context_sha256: e9576d90be1b25d5be9c6079d20170cb5eaf3ba5b7d5e60e3a595751a8a0e009
generated_at: 2026-12-14T13:37:06.052206+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/money-min.test.ts

## Purpose
Unit tests for `minMoney`, which returns the smallest of several `Money` amounts. The header comment states the goal: the result is typed as `Money` with no cast needed at the call site.

## Key elements
- `describe('minMoney')` with two cases:
  - **Smallest amount:** with `small` (2.5 EUR) and `big` (10 EUR), `minMoney(big, small)`, `minMoney(small, big)` and `minMoney(big, big, small)` all return `small`. This covers argument order, duplicate values and three arguments.
  - **Single argument:** `minMoney(only)` returns `only` (7 EUR).
- Both cases use `toBe`, so the returned value must be the same instance or value as the input, not just an equal one.

## Relationships
- Imports `minMoney` and `toMinorUnits` from `@domain-primitives/money`, the path alias for `src/domain-primitives/money.ts`.
- Uses `toMinorUnits(amount, 'EUR')` to build the `Money` fixtures.
- The tests use only EUR, so they don't cover mixed currencies.

## Notes
- The tests don't cover an empty argument list.
- `describe`, `it` and `expect` are used without imports, so they come from a global test runner setup.
