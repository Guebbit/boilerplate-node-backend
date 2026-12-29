---
source: src/infrastructure/persistence/decimal-field.ts
source_sha256: e0f282954e66f9947a02e8f63197479b095526761b9c41fadc19dbde2a884dab
context_sha256: 78888fc16e11318f5fbbde7228ca493584c675d2f6f7d423bfc78d5124eabe5a
generated_at: 2026-12-29T05:21:37.131402+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/decimal-field.ts

## Purpose
Defines an exact-decimal Mongoose field. Values are stored as `Decimal128` and handed up as plain decimal text such as `"19.9"`, never as a float and never with an exponent. `money-field` is built on top of it.

## Key elements
- `decimalPath(options)` returns a schema definition for one decimal field. It sets `type` to `Decimal128` (cast to look like a `String` type for Mongoose's typings) and adds a `get` that returns decimal text. It also adds a validator and an optional `default`. Options are `required`, `nonNegative` and `default` (`DecimalPathOptions`).
  - The validator requires a finite value. With `nonNegative` it also rejects negatives, because Mongoose ignores `min` and `max` on `Decimal128`.
  - Mongoose casts numbers and text on write, so the path has no setter.
- `decimalToString(value)` converts a `Decimal128`, string or number to plain-digit text. It returns `undefined` for anything else. It keeps the stored scale and does no padding.
- `stringifyDecimals(value)` walks a document or lean row in place, at any depth, and replaces every `Decimal128` with its text. It returns the same value.
- `decimalPlugin(schema)` is a Mongoose plugin. It adds a post hook on `find`, `findOne`, `findOneAndUpdate`, `findOneAndDelete` and `findOneAndReplace`. When the query is `.lean()`, the hook runs `stringifyDecimals` on the result.
- `isWalkable(value)` is exported. It returns true for plain objects and arrays only, so ObjectIds, Dates and Buffers are not walked.
- Internal helpers:
  - `isDecimal128` checks the `_bsontype` tag instead of using `instanceof`.
  - `toPlainDigits` rewrites exponent forms such as `1E-7` or `1e+21` as plain digits. It is hand-written because `Intl.NumberFormat` drops trailing zeros and rounds tiny values to 0.
  - `isWritableDecimal` builds the validator function.

## Relationships
- `money-field.ts` builds on this file. Its `toMinorUnits` reads the stored `Decimal128` that `toObject` returns, and its serializer pads the text to the currency's places. This file does neither. `tests/integration/persistence/money-field.test.ts` exercises that layering.
- `serialize.ts` supplies the `toJSON` transform that uses `stringifyDecimals`, as described in the header comment.
- `tests/unit/infrastructure/persistence/decimal-field.test.ts` and `tests/integration/persistence/decimal-field.test.ts` test this file.

## Notes
- Each read path gets its text from a different mechanism:
  - Hydrated documents use the path getter.
  - Lean reads use the plugin hook.
  - `toJSON` uses the serializer transform.
  - `toObject` returns the raw `Decimal128`.
- Aggregation results are not hooked and come back in the stored shape. This is deliberate, so that sums stay exact until read.
- Trailing zeros are not reliably preserved, so compare values rather than text.
- `decimalPlugin` only helps a schema that has at least one `decimalPath`, and the plugin must be applied to the schema for lean conversion to happen.
