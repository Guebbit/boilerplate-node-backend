---
source: tests/unit/domain-primitives/money.property.test.ts
source_sha256: f93045093d6f5a29e2e3acb3bc4a0775e33ddca32eea38982706e34108456e0e
context_sha256: 1afd3cca8123967fc85fd0808e9ad33a19d471a7bc569d04b36c65b1bad146e0
generated_at: 2026-12-14T08:55:40.197198+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/money.property.test.ts

## Purpose
Property-based tests (fast-check) for `src/domain-primitives/money.ts`. They check the module's claim that no monetary arithmetic can produce `NaN`, `Infinity` or a fraction of a minor unit, for every input. The arbitraries are deliberately hostile. Most cases use EUR (2 decimals); a separate describe block covers per-currency minor-unit exponents (JPY 0, KWD 3, etc.). Any counterexample found is meant to be added back as an ordinary `it()`.

## Key elements
- `RUN` — shared fast-check options: fixed seed `20_260_819`, `numRuns: PROPERTY_RUNS`, `endOnFailure: true`. Every `fc.assert` uses it.
- `asMoney(n)` — casts a literal integer to the branded `Money` type for hand-checked values.
- `anything()` — hostile arbitrary mixing doubles, integers, strings, booleans, `null`, `undefined`, `±Number.MAX_VALUE` and `'1e400'`.
- `realisticPrice()` — finite doubles in `[0, 1e6]`.
- `money()` — arbitrary `Money` built via `toMinorUnits(n / 100, EUR)`.
- Describe blocks, by function under test:
  - `toMinorUnits` totality: always a finite integer; junk becomes `NO_MONEY`; overflow is dropped to `NO_MONEY`.
  - `toMinorUnits` ↔ `toDecimalString`: round trip within half a cent, always exactly two decimals, idempotent.
  - Per-currency exponents:
    - JPY, KWD and EUR scaling.
    - The same raw count decodes differently per currency.
    - Unknown codes fall back to 2 places.
    - A table follows ISO 4217 for HUF, IDR, COP, PKR, LBP and IQD.
    - `minorUnitExponent` is checked for JPY, ISK, EUR, KWD, BHD and CLF.
  - Decimal-text parsing: digit by digit with no float, half-up rounding that keeps the sign, and exponent notation sent down the numeric path.
  - `fitsCurrency`: accepts amounts within the currency's places; refuses extra places and non-finite values.
  - `addMoney`: exact, associative, order-independent, empty call is `NO_MONEY`, finite under hostile input.
  - `scaleMoney`: matches repeated addition, zero count gives `NO_MONEY`, finite for any count.
  - `wholeCount`: always an integer; leaves genuine counts unchanged.
  - `subtractMoney`: exact integer subtraction; adding the subtrahend back gives the minuend.
  - `scaleMoneyByRate`: begins with "returns a finite integer for any rate". The rest of the file is not visible here.

## Relationships
- Imports from `@domain-primitives/money` (`src/domain-primitives/money.ts`): `addMoney`, `apportion`, `fitsCurrency`, `minorUnitExponent`, `NO_MONEY`, `scaleMoney`, `scaleMoneyByRate`, `subtractMoney`, `toDecimalString`, `toMinorUnits`, `wholeCount` and the `Money` type. This is the only unit under test.
- Imports `PROPERTY_RUNS` from `@tests/knobs` (`tests/support/knobs.ts`). It sets the run count; the module doc names the environment variable `TEST_PROPERTY_RUNS`.

## Notes
- The seed is fixed, so failures reproduce.
- `Money` is a brand with no public bare constructor. Tests cast with `asMoney`, or build values through `toMinorUnits`.
- The 2-decimal tests use EUR, so a wrong exponent would go unnoticed outside the exponent block. That block covers the case where the same minor-unit integer must decode differently per currency.
- Some expectations pin ISO 4217 exponents rather than `Intl`/CLDR display digits, which return 0 for HUF, IDR, COP, PKR, LBP and IQD. This is documented in a test comment.
- The module doc links to `docs/understand/tactical-ddd.md#_3-money`.
