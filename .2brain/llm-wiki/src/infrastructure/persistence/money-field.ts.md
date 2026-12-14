---
source: src/infrastructure/persistence/money-field.ts
source_sha256: ad1883159c110879c04af4de42b1842522b0488671ea4e0fd5218c7b8f9733b0
context_sha256: 650df3912e3f7396d73ca3f0c4e5c4cc6f7c168ad99c47fe0ed7df0d088cfc74
generated_at: 2026-12-14T08:01:14.485185+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/money-field.ts

## Purpose
Defines how monetary amounts are stored and read through Mongoose. Amounts are stored as `Decimal128` (exact, suitable for database `$sum`) while everything above the persistence layer sees decimal text such as `"19.9"`, never a float. The file supplies the schema definition, the read-side conversions, and the wire-padding helpers that make this work.

## Key elements
- `moneyPath(options?)` – schema definition for one money field: `Decimal128` type, a `money: true` marker option, a `decimalToString` getter, and a validator (must be finite, and non-negative if `nonNegative`). Also accepts `required` and `default`. No setter is needed because Mongoose casts text or numbers to `Decimal128`.
- `MoneyPathOptions` – the options interface for `moneyPath` (`required`, `nonNegative`, `default`).
- `moneyPlugin(schema)` – Mongoose plugin with a post hook on `find`, `findOne`, `findOneAndUpdate`, `findOneAndDelete` and `findOneAndReplace`. For `.lean()` queries it converts the returned `Decimal128` values to text. Aggregations are deliberately not hooked.
- `decimalToString(value)` – converts a `Decimal128` to text and passes strings through. Numbers become `String(number)`, and anything else gives `undefined`. It keeps whatever scale the database holds.
- `stringifyDecimals(value)` – recursively replaces every `Decimal128` in a document with its text, in place. It only walks plain objects and arrays.
- `moneyPathsOf(schema, prefix?)` – returns the dotted paths of all money fields in a schema, including embedded schemas (e.g. `refunds.amount`).
- `MoneyWalkableSchema` – a structural type exposing only `eachPath`, so schemas can be walked without depending on Mongoose types.
- `padMoneyPaths(serialized, paths, currency)` – pads every amount at the given dotted paths to the currency's decimal places, in place. It walks through objects and arrays and rounds values past the currency's places.

## Relationships
- `@domain-primitives/money` (`src/domain-primitives/money.ts`): provides `padDecimal`, which `padMoneyPaths` uses to apply the currency's places. Arithmetic itself stays in integer minor units there.
- `src/infrastructure/persistence/serialize.ts`: the module header names the serializer's transform as the `toJSON` path that calls `stringifyDecimals`. The comments refer to the serializer as the place that pads amounts using `moneyPathsOf` and `padMoneyPaths`.
- `tests/unit/infrastructure/persistence/money-field.test.ts` and `tests/integration/persistence/money-field.test.ts`: unit and integration tests for this module.

## Notes
- Three read paths exist: hydrated documents use the path getter, lean queries use the post-find hook, and `toJSON` uses `stringifyDecimals` via the serializer.
- `decimalToString` does not pad. Stored `Decimal128` values and `$sum` results lose trailing zeros, so `padMoneyPaths` is the only place `"19.90"` is produced.
- `isDecimal128` checks the `_bsontype` tag instead of `instanceof`, so it works across duplicate BSON library copies.
- `DECIMAL128_FOR_TEXT_FIELD` is a single cast, so that document interfaces can type the field as `string` even though Mongoose's definition types expect `String`.
- The validator uses a function-form message, because the `{PATH}` token only works in string messages.
- `moneyPathsOf` finds money fields by the custom `money: true` option on each path.
