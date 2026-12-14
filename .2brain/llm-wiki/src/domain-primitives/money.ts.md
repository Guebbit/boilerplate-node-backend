---
source: src/domain-primitives/money.ts
source_sha256: c40672af6cca65875a9729fa22c34a4a901203e297288d2541d51546d67cc256
context_sha256: cd12d7189ae81bc010ef234435f65698116f58c4ac324ba8d52307ef527f837c
generated_at: 2026-12-14T07:38:28.514423+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/money.ts

## Purpose
Defines `Money`, a branded integer type holding an amount in a currency's minor units, along with the helpers that convert it to and from decimal text and do exact arithmetic on it. Amounts are published as decimal strings at the currency's places, while all arithmetic between those boundaries runs on integers, so totals stay exact and order-independent. `Money` is a compile-time brand only. It is a plain number at runtime.

## Key elements
- **`Money` / `NO_MONEY`**: the branded number type, and the zero value that `addMoney` folds from.
- **`asMoney` (private)**: the single constructor. It maps non-finite values and `-0` to `0`.
- **`ISO_4217_EXPONENTS` (private)**: an in-repo table of ISO 4217 minor-unit exponents. Exponent 0 covers JPY, KRW and similar, 3 covers KWD, BHD and similar, and 4 covers CLF and UYW. Everything else listed is 2. Withdrawn codes are deliberately absent.
- **`isIso4217Code(code)`**: a table membership check. It expects an upper-case code.
- **`minorUnitExponent(currency)`**: returns the exponent from the table, defaulting to 2 for unlisted codes.
- **`toMinorUnits(value, currency)`**: reads an `unknown` value as `Money`. Plain decimal text (including `Decimal128` output) is parsed digit by digit, with half-up rounding on the first dropped digit. A `number` is multiplied and rounded. Anything unusable becomes `NO_MONEY`.
- **`toDecimalString(amount, currency)`**: formats `Money` as plain decimal text padded to the currency's places, such as `"19.90"`, `"1000"` or `"1.500"`. It uses `BigInt` to avoid exponent notation.
- **`padDecimal(value, currency)`**: normalizes any amount to padded decimal text by chaining `toMinorUnits` and `toDecimalString`.
- **`formatMoney(locale, amount, currency)`**: locale-aware currency formatting through `Intl.NumberFormat`. The fraction digits come from the pinned table, not from CLDR.
- **`fitsCurrency(amount, currency)`**: true when plain decimal text has no non-zero digits past the currency's places. Trailing zeros are ignored.
- **Arithmetic**:
  - `addMoney(...amounts)`
  - `subtractMoney(a, b)`
  - `minMoney(first, ...rest)`
  - `scaleMoney(amount, count)`: multiplies by a whole count.
  - `averageMoney(amount, count)`: rounds half-up and returns `NO_MONEY` when `count <= 0`.
  - `scaleMoneyByRate(amount, rate)`: the one place a fractional rate multiply rounds, half-up.
- **`wholeCount(count)`**: coerces `unknown` to a finite rounded integer, defaulting to 0.

## Relationships
- `src/infrastructure/persistence/money-field.ts` and `src/infrastructure/config/fields.ts` are infrastructure neighbors. They are consumers of this module's conversion and validation helpers (exact usage not visible here).
- The unit tests `format-money.test.ts`, `money-average.test.ts`, `money-min.test.ts` and `money.property.test.ts` cover `formatMoney`, `averageMoney`, `minMoney` and the general money properties.
- `tests/cross-cutting/money-conformance.test.ts` and `tests/integration/persistence/money-field.test.ts` cover cross-cutting conformance and persistence round-trips respectively.

## Notes
- The exponent table is pinned to ISO 4217 on purpose. `Intl`/CLDR reports 0 places for several currencies (AFN, ALL, COP, HUF, IDR and others) where ISO says 2, and IQD where ISO says 3.
- `minorUnitExponent` falls back to 2 for any unknown code. Use `isIso4217Code` when you need to reject unknown codes.
- `scaleMoneyByRate` rounds half-up with `Math.round`, so negative results round toward +∞. A comment in the source says this is harmless today because the amounts passed in are non-negative.
- `toMinorUnits` treats `number` inputs through a float multiply. Only text inputs get the exact digit-moving path. Exponent-form strings and other non-plain strings fall back to the numeric path.
- `toDecimalString` assumes an integer `Money`. It relies on `BigInt(Math.abs(amount))`.
- `formatMoney` passes its `amount` to `Intl.NumberFormat` after a cast, with the comment saying the value is already numeric by construction.
