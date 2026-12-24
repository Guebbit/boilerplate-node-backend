---
source: src/domain-primitives/money.ts
source_sha256: c40672af6cca65875a9729fa22c34a4a901203e297288d2541d51546d67cc256
context_sha256: e079156f6394d2bab61ba63826d33af3c667fbb2d52899cdb73f0589c8214d6e
generated_at: 2026-12-24T23:29:44.023127+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/money.ts

## Purpose
Defines `Money`, an amount held as a whole number of minor units, and the helpers around it. The contract publishes decimal strings at the currency's places, and arithmetic in between runs on integers, so totals stay exact and order-independent. Minor-unit exponents come from a pinned ISO 4217 table, not from the runtime's `Intl`/CLDR data.

## Key elements
- `Money`: a branded `number` type. The brand exists only at compile time. `toDecimalString` is the intended way back out.
- `NO_MONEY`: zero, the identity that `addMoney` folds from.
- `asMoney` (private): the single constructor. It maps non-finite values and `-0` to `NO_MONEY`.
- `ISO_4217_EXPONENTS` (private): the pinned table. Exponent 2 is the default, with exception lists for 0, 3 and 4 (CLF, UYW). Withdrawn codes are absent.
- `isIso4217Code(code)`: a table-membership check.
- `minorUnitExponent(currency)`: returns the table's exponent, or 2 for unlisted codes.
- `toMinorUnits(value, currency)`: reads an `unknown` value as `Money`. Plain decimal text, such as a `Decimal128` or a numeric string, is read digit by digit and rounded half-up on the first dropped digit. A `number` is multiplied and rounded.
- `toDecimalString(amount, currency)`: formats `Money` as padded decimal text, such as `"19.90"`, `"1000"` or `"1.500"`. It uses `BigInt` to avoid exponent notation.
- `padDecimal(value, currency)`: re-spells any amount at exactly the currency's places by composing `toMinorUnits` and `toDecimalString`.
- `formatMoney(locale, amount, currency)`: formats with `Intl.NumberFormat`, forcing the fraction digits to the pinned exponent.
- `fitsCurrency(amount, currency)`: true when plain decimal text has no non-zero digits past the currency's places.
- `addMoney(...amounts)`, `subtractMoney`, `minMoney`: exact integer arithmetic and minimum.
- `wholeCount(count)`: coerces anything to a finite rounded integer, defaulting to 0.
- `scaleMoney(amount, count)`: multiplies by a whole count.
- `averageMoney(amount, count)`: divides and rounds half-up. It returns `NO_MONEY` when `count` is not positive.
- `scaleMoneyByRate(amount, rate)`: applies a fractional rate and rounds half-up. It is the only place a rate multiply rounds.

## Relationships
- `docs/understand/tactical-ddd-money.md` is the related documentation page for the Money pattern.
- `src/infrastructure/persistence/money-field.ts` is a persistence-layer neighbor. The doc comments describe stored `Decimal128` values being read through `toMinorUnits` and padded back with `padDecimal`.
- `src/infrastructure/config/fields.ts` is a graph neighbor. The shown content doesn't say how it uses this module.
- Tests cover this module:
  - `tests/unit/domain-primitives/money.property.test.ts`
  - `tests/unit/domain-primitives/money-average.test.ts`
  - `tests/unit/domain-primitives/money-min.test.ts`
  - `tests/unit/domain-primitives/format-money.test.ts`
  - `tests/cross-cutting/money-conformance.test.ts`
  - `tests/integration/persistence/money-field.test.ts`

## Notes
- Currency-specific scaling matters. JPY/KRW have exponent 0, and KWD/BHD have exponent 3. Never assume a factor of 100.
- `minorUnitExponent` falls back to 2 for any code, so it can't validate codes. Use `isIso4217Code` for that.
- The pinned table deliberately differs from `Intl` (CLDR), which gives 0 for several currencies where ISO 4217 says 2.
- `scaleMoneyByRate` rounds half-up toward +∞, so negative half values behave unexpectedly (`Math.round(-0.5) === -0`). The code notes this is harmless today because amounts passed in are `min: 0`.
- `toMinorUnits` treats input that isn't plain decimal text, such as exponent form or junk, as a number via `Number(value)`. Non-finite results become `NO_MONEY`.
- The `formatMoney` cast to `` `${number}` `` is a type narrowing only. Callers must pass numeric text or a number.
