---
source: tests/unit/domain-primitives/money-average.test.ts
source_sha256: 0a51f592dd17d5758d82bbf523154b459ecb2403f3f143d3270c88acaee108a7
context_sha256: e9576d90be1b25d5be9c6079d20170cb5eaf3ba5b7d5e60e3a595751a8a0e009
generated_at: 2026-12-14T13:37:01.792111+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/money-average.test.ts

## Purpose
Unit tests for `averageMoney`, which computes an average order value from a total amount and an order count. The tests focus on rounding the result to a whole minor unit and on the empty case, where no orders yields no money rather than a division by zero.

## Key elements
- **`describe('averageMoney')`**: the only suite, with two tests.
- **Even sharing and half-up rounding**: uses EUR amounts and compares against `toMinorUnits` results.
  - 10 over 4 gives 2.50.
  - 10 over 3 gives 3.33.
  - 0.05 over 2 gives 0.03, which shows halves round up (0.025 becomes 0.03).
- **Empty case**: `averageMoney(toMinorUnits(10, 'EUR'), 0)` returns `NO_MONEY`.

## Relationships
- Imports `NO_MONEY`, `averageMoney` and `toMinorUnits` from `@domain-primitives/money`, which resolves to `src/domain-primitives/money.ts`.
- `averageMoney` is the function under test.
- `toMinorUnits` builds the inputs and expected values.
- `NO_MONEY` is the expected result for a zero count.

## Notes
- Expected values are built with `toMinorUnits(...)`, not raw integers, so the tests don't show the underlying minor-unit representation.
- Results are compared with `toBe` (strict equality), so `NO_MONEY` is checked by identity or primitive equality.
- Only EUR is tested.
