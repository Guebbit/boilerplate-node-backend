---
source: tests/unit/domain-primitives/money.property.test.ts
source_sha256: f93045093d6f5a29e2e3acb3bc4a0775e33ddca32eea38982706e34108456e0e
context_sha256: 1afd3cca8123967fc85fd0808e9ad33a19d471a7bc569d04b36c65b1bad146e0
generated_at: 2026-12-14T13:37:16.075464+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/money.property.test.ts

## Purpose
Property-based (fast-check) and example tests for `src/domain-primitives/money.ts`. They check the `Money` module's claim that monetary arithmetic can never yield `NaN`, `Infinity` or a fraction of a minor unit, for any input. The arbitraries are deliberately hostile. A fixed seed makes failures reproducible, and any counterexample found is meant to be copied into an ordinary `it()`. Most cases use EUR (2 decimals). A dedicated block covers per-currency minor-unit exponents.

## Key elements
- `asMoney(minorUnits)`: casts a literal integer to the branded `Money` type. It is only for hand-verified test values.
- `RUN`: shared fast-check options, with a fixed seed (`20_260_819`), `numRuns` from `PROPERTY_RUNS` and `endOnFailure: true`.
- `EUR`: the default currency constant.
- `anything()`: arbitrary mixing doubles, integers, strings, booleans, `null`, `undefined`, `±Number.MAX_VALUE` and `'1e400'`.
- `realisticPrice()`: finite doubles from 0 to 1e6.
- `money()`: arbitrary `Money` built via `toMinorUnits(n / 100, EUR)`, defined mid-file for the `subtractMoney` block.
- `describe` blocks, by function under test:
  - `toMinorUnits` totality: always returns a finite integer. Junk input gives `NO_MONEY`, and so does an amount whose minor units overflow.
  - `toMinorUnits` ↔ `toDecimalString`: round-trips to within half a cent, always formats as `-?\d+\.\d{2}`, and is idempotent.
  - Per-currency exponents:
    - JPY has 0 decimals and KWD has 3.
    - The same raw minor-unit integer decodes differently per currency.
    - Unknown codes fall back to 2 decimals.
    - A pinned ISO 4217 table is followed (HUF, IDR, COP, PKR, LBP = 2; IQD = 3) rather than the CLDR/`Intl` digits.
    - `minorUnitExponent` is checked for JPY, ISK, EUR, KWD, BHD and CLF.
  - Decimal text parsing: digit by digit with no float, half-up rounding on the first dropped digit, sign kept, and exponent notation sent down the numeric path.
  - `fitsCurrency`: accepts amounts with no more places than the currency has. It rejects extra places and `NaN`/`Infinity`. Anything produced by `toDecimalString` fits.
  - `addMoney`: exact, associative and order-independent. An empty call gives `NO_MONEY`, and the result stays finite for hostile terms.
  - `scaleMoney`: matches repeated addition, gives `NO_MONEY` for a zero count, and stays finite for any count.
  - `wholeCount`: always an integer, and leaves a genuine count unchanged.
  - `subtractMoney`: exact integer subtraction, and adding the subtrahend back reconstructs the minuend.
  - `scaleMoneyByRate`: the block begins with "returns a finite integer for any rate at all". The rest is not shown.

## Relationships
- Imports from `@domain-primitives/money` (`src/domain-primitives/money.ts`): `addMoney`, `apportion`, `fitsCurrency`, `minorUnitExponent`, `NO_MONEY`, `scaleMoney`, `scaleMoneyByRate`, `subtractMoney`, `toDecimalString`, `toMinorUnits`, `wholeCount` and the `Money` type. This is the only module under test.
- Imports `PROPERTY_RUNS` from `@tests/knobs` (`tests/support/knobs.ts`). That sets the run count for every property, and the file's doc comment ties it to `TEST_PROPERTY_RUNS`.

## Notes
- The file's `@see` link points to `docs/understand/tactical-ddd.md#_3-money`.
- `Money` is a brand and the module exposes no bare constructor. Tests therefore either go through `toMinorUnits` or use `asMoney`.
- Most checks run through `toMinorUnits(value, EUR)`, so failures can come from the parser as well as the operation under test.
- Properties use `RUN`'s fixed seed. Changing the seed or `PROPERTY_RUNS` changes which inputs are explored.
