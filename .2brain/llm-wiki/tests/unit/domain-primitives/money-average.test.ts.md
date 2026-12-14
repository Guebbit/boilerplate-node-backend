---
source: tests/unit/domain-primitives/money-average.test.ts
source_sha256: 0a51f592dd17d5758d82bbf523154b459ecb2403f3f143d3270c88acaee108a7
context_sha256: e9576d90be1b25d5be9c6079d20170cb5eaf3ba5b7d5e60e3a595751a8a0e009
generated_at: 2026-12-14T08:55:26.367061+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/money-average.test.ts

## Purpose
Unit tests for `averageMoney` from the money domain primitive. They cover two behaviors: the result is rounded half-up to a whole minor unit, and an empty set of orders yields no money rather than a division by zero.

## Key elements
- `describe('averageMoney')`: the single test suite, with two cases.
- **Rounding case**: checks that `averageMoney(toMinorUnits(10, 'EUR'), 4)` equals `toMinorUnits(2.5, 'EUR')`. It also checks that 10 EUR over 3 gives `toMinorUnits(3.33, 'EUR')`, and that 0.05 EUR over 2 gives `toMinorUnits(0.03, 'EUR')` (the half-up case).
- **Empty case**: `averageMoney(toMinorUnits(10, 'EUR'), 0)` returns `NO_MONEY`.

## Relationships
- Imports `NO_MONEY`, `averageMoney` and `toMinorUnits` from `@domain-primitives/money`, which resolves to `src/domain-primitives/money.ts`. That module is the only code under test.
- `toMinorUnits` builds the inputs and expected values. `NO_MONEY` is the expected result for a zero count.

## Notes
- Results are compared with `toBe`, so money values are compared by strict equality. Both sides are built with `toMinorUnits`.
- All cases use the `'EUR'` currency.
- The `@domain-primitives` path alias must be configured for the test runner.
