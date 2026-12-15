---
source: src/domain-primitives/money.ts
source_sha256: c40672af6cca65875a9729fa22c34a4a901203e297288d2541d51546d67cc256
context_sha256: cd12d7189ae81bc010ef234435f65698116f58c4ac324ba8d52307ef527f837c
generated_at: 2026-12-14T10:28:54.944676+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/money.ts

## Purpose
Defines `Money`, a branded number holding an amount as a whole count of minor units, plus the helpers that convert it to and from decimal text and do arithmetic on it. Arithmetic stays in integers so totals are exact and order-independent. Decimal strings appear only at the boundaries, at each currency's number of places.

## Key elements
- `Money` — type-only brand (`number & { [MONEY_BRAND]: true }`). It is the same integer at runtime and a distinct type at compile time.
- `NO_MONEY` — zero, the identity that `addMoney` folds from.
- `asMoney` (private) — the one constructor. It maps non-finite values and `-0` to `0`.
- `ISO_4217_EXPONENTS` (private) — pinned table of minor-unit exponents (0, 2, 3 or 4). It is deliberately independent of `Intl`/CLDR, and withdrawn codes are absent.
- `isIso4217Code(code)` — whether a code is in the pinned table.
- `minorUnitExponent(currency)` — decimal places for a currency. It falls back to 2 for codes not in the table.
- `toMinorUnits(value, currency)` — reads `unknown` input as `Money`. Plain decimal text (strings, `Decimal128`) is parsed digit by digit and rounded half-up on the first dropped digit. Numbers are multiplied by `10 ** exponent` and rounded.
- `toDecimalString(amount, currency)` — the way back out. Returns padded plain decimal text, such as `"19.90"`, `"1000"` for JPY or `"1.500"` for KWD. It uses `BigInt` to avoid exponent notation.
- `padDecimal(value, currency)` — re-spells any amount at exactly the currency's places by composing `toMinorUnits` and `toDecimalString`.
- `formatMoney(locale, amount, currency)` — `Intl.NumberFormat` currency formatting, with fraction digits forced to the pinned exponent.
- `fitsCurrency(amount, currency)` — true if plain decimal text has no non-zero digits beyond the currency's places. Trailing zeros are ignored.
- `addMoney(...amounts)`, `subtractMoney(a, b)`, `minMoney(first, ...rest)` — integer arithmetic and minimum.
- `wholeCount(count)` — coerces `unknown` to a finite rounded integer, defaulting to 0.
- `scaleMoney(amount, count)` — multiplies by a whole count, coerced through `wholeCount`.
- `averageMoney(amount, count)` — `Math.round(amount / count)`. Returns `NO_MONEY` when `count` is not positive.
- `scaleMoneyByRate(amount, rate)` — fractional share, rounded with `Math.round`. It is documented as the one place a rate multiply rounds.

## Relationships
- `src/infrastructure/persistence/money-field.ts` and `src/infrastructure/config/fields.ts` are the infrastructure neighbors that depend on this module. Their exact usage is not visible here. The `toMinorUnits`/`padDecimal` docs mention stored `Decimal128` values and raw aggregate output.
- Tests exercise it from several angles:
  - `tests/unit/domain-primitives/format-money.test.ts` (formatting)
  - `money-average.test.ts` and `money-min.test.ts` (`averageMoney` and `minMoney`)
  - `money.property.test.ts` (property tests)
  - `tests/cross-cutting/money-conformance.test.ts` (conformance)
  - `tests/integration/persistence/money-field.test.ts` (the persistence field)

## Notes
- Always pass the currency to `toMinorUnits`/`toDecimalString`. JPY/KRW have no minor unit and KWD/BHD have three places, so never assume a factor of 100.
- `minorUnitExponent` accepts any string and defaults to 2. Use `isIso4217Code` to validate codes.
- `toMinorUnits` yields `NO_MONEY` for unparseable input, because `asMoney` normalises `NaN` to 0.
- `scaleMoneyByRate` and `averageMoney` use `Math.round`, which rounds negative halves toward +∞. The source notes this is harmless today because the amounts passed in are non-negative.
- `formatMoney` casts its `amount` argument for typing. The comment says the value is already numeric text by then.
