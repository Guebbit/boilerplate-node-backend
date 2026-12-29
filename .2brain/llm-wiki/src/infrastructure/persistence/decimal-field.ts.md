---
source: src/infrastructure/persistence/decimal-field.ts
source_sha256: e0f282954e66f9947a02e8f63197479b095526761b9c41fadc19dbde2a884dab
context_sha256: 78888fc16e11318f5fbbde7228ca493584c675d2f6f7d423bfc78d5124eabe5a
generated_at: 2026-12-29T06:10:17.791396+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/decimal-field.ts

## Purpose
Defines an exact-decimal field type for Mongoose models. Values are stored as `Decimal128` but exposed to callers as plain decimal text (e.g. `"19.9"`), never as a float or an exponent form. `money-field` builds on it.

## Key elements
- **`decimalPath(options)`**: returns a schema definition (`type` is `Decimal128` cast to look like a `String` for typing). It sets `required`, an optional `default`, and a getter (`decimalToString`) that makes hydrated reads return text. A validator rejects non-finite values, and rejects negatives when `nonNegative` is set, because Mongoose ignores `min`/`max` on `Decimal128`. Mongoose casts numbers or text written to the path, so there is no setter.
- **`DecimalPathOptions`**: `required`, `nonNegative`, `default` (a string).
- **`decimalToString(value)`**: converts a `Decimal128`, string or number to plain digits, expanding exponent notation without losing digits. It returns `undefined` for anything else, including an absent field. It keeps the stored scale and does no padding.
- **`stringifyDecimals(value)`**: walks a document or array and replaces every `Decimal128` with its text, in place. It returns the value itself, or the text if the value was a `Decimal128`.
- **`decimalPlugin(schema)`**: a Mongoose plugin. A post hook on `find`, `findOne`, `findOneAndUpdate`, `findOneAndDelete` and `findOneAndReplace` runs `stringifyDecimals` on the result, but only when the query used `.lean()`.
- **`isWalkable(value)`**: exported guard that matches plain objects and arrays only. It excludes ObjectId, Date and Buffer.

## Relationships
- **`money-field.ts`**: builds on this module's decimal field, per the module doc. The doc also says money reads stored values with `toMinorUnits` and pads text to the currency's places in its own serializer.
- **`serialize.ts`**: the module doc names the serializer's transform as the `toJSON` path, where `stringifyDecimals` is used.
- **Tests**: `tests/unit/infrastructure/persistence/decimal-field.test.ts` and `tests/integration/persistence/decimal-field.test.ts` cover this file. `tests/integration/persistence/money-field.test.ts` covers the money layer built on it.

## Notes
- Read behaviour by access path:
  - Hydrated: the path getter.
  - Lean: the plugin's post-find hook.
  - `toJSON`: the serializer's `stringifyDecimals`.
  - `toObject`: still returns the raw `Decimal128`. Use `decimalToString`.
- Aggregations are not hooked and return the stored shape, so a `$sum` stays exact until it is read.
- Trailing zeros are not reliably kept, so compare values rather than text.
- `isDecimal128` checks the `_bsontype` tag rather than `instanceof`, so it works across copies of the BSON library.
- The exponent expansion is hand-written because `Intl.NumberFormat` drops trailing zeros and rounds tiny values to 0.
- The validator's message is a function, because Mongoose's `{PATH}` token only works in string messages.
