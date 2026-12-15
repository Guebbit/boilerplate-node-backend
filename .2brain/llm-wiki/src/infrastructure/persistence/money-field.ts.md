---
source: src/infrastructure/persistence/money-field.ts
source_sha256: ad1883159c110879c04af4de42b1842522b0488671ea4e0fd5218c7b8f9733b0
context_sha256: 650df3912e3f7396d73ca3f0c4e5c4cc6f7c168ad99c47fe0ed7df0d088cfc74
generated_at: 2026-12-14T10:52:50.395080+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/money-field.ts

## Purpose
Defines how money is stored and read in Mongoose models. Amounts are stored as BSON `Decimal128`, while everything above the persistence layer sees exact decimal text (e.g. `"19.9"`), never a float. The file supplies the schema definition, read-side conversion for hydrated and lean reads, and the helpers the serializer uses to pad amounts to a currency's places.

## Key elements
- `moneyPath(options?)`: returns a schema field definition: `Decimal128` type (cast to look like a `String` type), a `money: true` marker, `get: decimalToString`, and a validator requiring a finite amount (and non-negative if `nonNegative`). Supports `required`, `nonNegative` and `default`.
- `MoneyPathOptions`: the options interface for `moneyPath`.
- `moneyPlugin(schema)`: Mongoose plugin adding a post hook on `find`, `findOne`, `findOneAndUpdate`, `findOneAndDelete` and `findOneAndReplace`. When the query is `.lean()`, it converts `Decimal128` values in the result to text.
- `decimalToString(value)`: `Decimal128` → text; strings and numbers → text; anything else → `undefined`. Does not pad.
- `stringifyDecimals(value)`: recursively replaces `Decimal128` values with text, in place, through plain objects and arrays. Used for lean results and by the serializer's transform.
- `moneyPathsOf(schema, prefix?)`: collects dotted paths of all `money: true` fields, including embedded schemas (e.g. `refunds.amount`).
- `MoneyWalkableSchema`: structural type (only `eachPath`) so schemas can be walked without importing Mongoose types.
- `padMoneyPaths(serialized, paths, currency)`: pads each amount at the given paths, in place, through nested objects and arrays, using `padDecimal`. Values beyond the currency's places are rounded; absent fields stay absent.

## Relationships
- `@domain-primitives/money` (`src/domain-primitives/money.ts`): supplies `padDecimal`, which `padMoneyPaths` uses for padding. Arithmetic stays in integer minor units there.
- `src/infrastructure/persistence/serialize.ts`: the serializer is the consumer of `stringifyDecimals` (via the `toJSON` transform), `moneyPathsOf` and `padMoneyPaths`. The `MoneyWalkableSchema` comment refers to its `SerializableSchema`.
- `tests/unit/infrastructure/persistence/money-field.test.ts` and `tests/integration/persistence/money-field.test.ts`: unit and integration tests for this file.

## Notes
- Hydrated reads are covered by the path getter, `toJSON` by the serializer, and lean reads by the plugin hook. Aggregation output is deliberately not hooked, so a `$sum` stays exact until read as minor units.
- The database may drop trailing zeros (`$inc`/`$sum`), so `decimalToString` keeps the stored scale. Padding to the currency's places happens only in `padMoneyPaths`.
- `isDecimal128` checks the `_bsontype` tag rather than `instanceof`, so it works across multiple copies of the BSON library.
- `Decimal128` has no `min`, so non-negativity is enforced by the validator. The validator's message is function-form because `{PATH}` tokens only work in string messages.
- `moneyPathsOf` finds money fields via the custom `money` option on the path.
- The plugin only mutates results when the query is lean.
