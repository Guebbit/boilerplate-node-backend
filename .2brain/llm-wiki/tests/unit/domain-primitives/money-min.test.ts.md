---
source: tests/unit/domain-primitives/money-min.test.ts
source_sha256: 5bfca827be1dd37ee97d5fdb6f3dd862d483203dc3d6c7f15e4044334a4314c8
context_sha256: e9576d90be1b25d5be9c6079d20170cb5eaf3ba5b7d5e60e3a595751a8a0e009
generated_at: 2026-12-14T08:55:30.806656+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/money-min.test.ts

## Purpose
Unit tests for `minMoney` from the money domain primitive. The file's header comment describes `minMoney` as returning the smaller of some amounts, typed as `Money`, with no cast needed at the call site.

## Key elements
- `describe('minMoney')` with two cases:
  - **Smallest amount:** builds `small` (2.5 EUR) and `big` (10 EUR) with `toMinorUnits`. It checks that `minMoney(big, small)`, `minMoney(small, big)` and `minMoney(big, big, small)` all return `small`. This covers either argument order and more than two arguments, including duplicates.
  - **Single amount:** `minMoney(only)` returns `only` when it is the sole argument (7 EUR).

## Relationships
- Imports `minMoney` and `toMinorUnits` from `@domain-primitives/money`, which resolves to `src/domain-primitives/money.ts`. That module is the code under test. `toMinorUnits(amount, currency)` is used only to build test inputs.

## Notes
- Assertions use `toBe`, which checks reference equality. The tests therefore expect `minMoney` to return one of the original arguments, not a new equal value. If `Money` values are primitives, `toBe` still compares by value.
- All amounts are in EUR. The tests don't cover mixed currencies, an empty argument list or equal-valued distinct amounts.
- `describe` and `it` are used without imports, so the test runner must provide them as globals.
