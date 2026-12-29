---
source: src/domain-primitives/money.ts
source_sha256: b01af0f5b0244cb8542e84ce831ca1a5060e1b31633ce819d5b959ee87ba371d
context_sha256: dc2b2db8920e3f017f4d824b946095bfe2f2af5cc9df6a263213c3761e57f7e4
generated_at: 2026-12-29T06:00:59.969259+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/money.ts

## Purpose
Defines `Money`, a branded integer type holding an amount in a currency's minor units, plus the helpers that convert it to and from decimal strings and do arithmetic on it. Arithmetic stays in integers so totals are exact and order-independent. Decimal strings only appear at the boundaries (wire, storage, display). Currency exponents come from an ISO 4217 table pinned in the file, not from the runtime's `Intl` data.

## Key elements
- `Money`: a compile-time-only brand over `number` (`unique symbol`). It is a plain number at runtime.
- `NO_MONEY`: zero, the identity for addition.
- `asMoney` (private): the one constructor. It turns non-finite values and `-0` into `0`.
- `ISO_4217_EXPONENTS` (private): the pinned table. Exponent 2 is the default list. The exceptions are 0 (JPY, KRW and others), 3 (KWD, BHD, IQD and others) and 4 (CLF, UYW). Withdrawn codes are absent.
- `isIso4217Code(code)`: checks whether the table lists a code.
- `minorUnitExponent(currency)`: returns the table's exponent, or 2 for an unlisted code.
- `toMinorUnits(value, currency)`: parses an `unknown` value into `Money`.
  - Plain decimal text (including `Decimal128` output) is read by moving digits, with half-up rounding on the first dropped digit.
  - A `number` is multiplied by `10 ** exponent` and rounded.
- `toDecimalString(amount, currency)`: the way back out of `Money`. It produces padded decimal text such as `"19.90"`, `"1000"` for JPY and `"1.500"` for KWD. It uses `BigInt` to avoid exponent notation.
- `padDecimal(value, currency)`: re-spells any amount at exactly the currency's places, as `toMinorUnits` followed by `toDecimalString`.
- `formatMoney(locale, amount, currency)`: formats with `Intl.NumberFormat` as currency, with fraction digits forced to the pinned exponent.
- `fitsCurrency(amount, currency)`: true if the plain decimal text has no non-zero digits past the currency's places.
- `addMoney(...amounts)`, `subtractMoney`, `minMoney`: exact integer arithmetic and minimum.
- `wholeCount(count)`: coerces any value to a finite rounded integer, or 0.
- `scaleMoney(amount, count)`: multiplies by a whole count.
- `averageMoney(amount, count)`: rounds half-up, and returns `NO_MONEY` when `count` is not positive.
- `scaleMoneyByRate(amount, rate)`: applies a fractional rate and rounds half-up. It is the only place a rate multiply rounds.
- The file also contains a pro-rata splitting function. The visible content cuts off before its definition.

## Relationships
- `src/infrastructure/persistence/money-field.ts` and `src/infrastructure/config/fields.ts` are infrastructure neighbors. The file's doc comments describe stored `Decimal128` and wire decimal strings as the inputs these conversions handle.
- Tests exercising this module:
  - `tests/unit/domain-primitives/format-money.test.ts`
  - `tests/unit/domain-primitives/money-average.test.ts`
  - `tests/unit/domain-primitives/money-min.test.ts`
  - `tests/unit/domain-primitives/money.property.test.ts`
  - `tests/cross-cutting/money-conformance.test.ts`
  - `tests/integration/persistence/decimal-field.test.ts`

## Notes
- Always pass the currency to the conversion helpers. A JPY amount is not scaled by 100, and a KWD amount uses 3 places.
- `minorUnitExponent` falls back to 2 for any unknown code, so use `isIso4217Code` to validate a code.
- `scaleMoneyByRate` rounds half-up, which moves a negative result toward +∞ (`Math.round(-0.5)` gives `-0`). The doc comment says not to pass negative amounts until that is settled.
- `toMinorUnits` only takes the digit-moving path for plain decimal text. Exponent-form text or junk goes through `Number(...)` and a multiply.
- `Money` values are plain numbers, so a JS double's integer range (2^53) still limits them.
- The table source is documented as SIX List One, published 2026-09-17.
