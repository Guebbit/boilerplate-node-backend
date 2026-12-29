---
source: src/domain-primitives/money.ts
source_sha256: b01af0f5b0244cb8542e84ce831ca1a5060e1b31633ce819d5b959ee87ba371d
context_sha256: dc2b2db8920e3f017f4d824b946095bfe2f2af5cc9df6a263213c3761e57f7e4
generated_at: 2026-12-29T05:13:53.913926+00:00
model: claude-code:claude-sonnet-5-5
---

# src/domain-primitives/money.ts

## Purpose
Defines `Money`, a branded integer type holding an amount in a currency's minor units. It also defines the conversions and arithmetic around it. The contract exposes decimal strings, but all arithmetic between the boundaries is done in integers, so totals stay exact and independent of order. `Money` is a compile-time brand only, so `toDecimalString` is the only way back out to text.

## Key elements
- **`Money`** is `number & { brand }`. **`NO_MONEY`** is the zero value.
- **`asMoney`** (private) is the single constructor. It normalises non-finite values and `-0` to 0.
- **`ISO_4217_EXPONENTS`** (private) is a pinned in-repo table of minor-unit exponents. Exponent 2 is the default. The exceptions are 0 (JPY, KRW, ...), 3 (KWD, BHD, IQD, ...) and 4 (CLF, UYW).
- **`isIso4217Code(code)`** is a table membership check. It refuses withdrawn codes such as ANG, BGN and HRK.
- **`minorUnitExponent(currency)`** returns the currency's decimal places. Codes not in the table get 2.
- **`toMinorUnits(value, currency)`** takes `unknown`. Plain decimal text, such as a string or `Decimal128` output, is read digit by digit with no float involved, and digits past the exponent round half-up. A `number` is multiplied by `10 ** exponent` and rounded.
- **`toDecimalString(amount, currency)`** writes plain decimal text padded to exactly the currency's places, such as `"19.90"`, `"1000"` or `"1.500"`. It moves digits and uses `BigInt`, so there is no float division and no exponent notation.
- **`padDecimal(value, currency)`** re-spells any amount at the currency's places by composing `toMinorUnits` and `toDecimalString`.
- **`formatMoney(locale, amount, currency)`** formats with `Intl.NumberFormat` but takes the fraction digits from the pinned table rather than CLDR.
- **`fitsCurrency(amount, currency)`** checks that a plain-text amount has no non-zero value past the currency's places. `"19.990"` EUR passes and `"19.999"` EUR fails.
- **Arithmetic:**
  - `addMoney(...amounts)` and `subtractMoney` use exact integer arithmetic.
  - `minMoney` returns the smallest amount.
  - `scaleMoney(amount, count)` multiplies by a whole count.
  - `wholeCount` coerces any input to a finite, rounded integer, or 0.
  - `averageMoney(amount, count)` rounds half-up, and returns `NO_MONEY` when `count <= 0`.
  - `scaleMoneyByRate(amount, rate)` rounds half-up and is the only place a rate multiply rounds.
- The file continues past the visible portion with at least a pro-rata split function, which this page does not describe.

## Relationships
- `src/infrastructure/persistence/money-field.ts` and `src/infrastructure/config/fields.ts` are infrastructure neighbours that sit at the storage and config boundary. The file's text says stored `Decimal128` amounts go through these conversions.
- The unit tests cover specific pieces:
  - `format-money.test.ts` covers `formatMoney`.
  - `money-average.test.ts` covers `averageMoney`.
  - `money-min.test.ts` covers `minMoney`.
  - `money.property.test.ts` covers property-based checks.
- `tests/cross-cutting/money-conformance.test.ts` and `tests/integration/persistence/decimal-field.test.ts` check conformance and decimal persistence behaviour.

## Notes
- Never use `Intl`'s own currency digits. CLDR gives 0 for several currencies where ISO 4217 says 2 (for example COP, HUF, IDR), so the file pins its own table. The table's source is SIX List One, published 2026-09-17.
- `minorUnitExponent` falls back to 2 for unknown codes. Use `isIso4217Code` when validation is needed.
- `scaleMoneyByRate` rounds half-up, which sends negative halves toward +∞ (`Math.round(-0.5) === -0`). The doc comment warns against passing negative amounts until this is settled.
- Callers must pass the correct currency to `toMinorUnits` and `toDecimalString`. Neither one assumes a hundredth.
- `formatMoney` casts its amount to satisfy `Intl`'s typing. The comment says the value is expected to be numeric already, from the `DecimalAmount` pattern or `toDecimalString`.
