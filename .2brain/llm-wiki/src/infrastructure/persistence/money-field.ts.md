---
source: src/infrastructure/persistence/money-field.ts
source_sha256: ea6b455885afda4bfc8a448c13e6586349c7b9df2ef762d6faf127fe3e91ffc9
context_sha256: 4f9c688f6b61ea528f60ff379abcedd24368a75143ab017d5d19826db11602e2
generated_at: 2026-12-29T06:10:36.924511+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/money-field.ts

## Purpose
Defines how money is stored and serialized. A money field is an exact decimal field (Decimal128, via `decimal-field`) tagged as money. On the way out, the serializer pads each amount to its currency's decimal places (e.g. `"19.90"`). Decimal128 is used because MongoDB advises against `double` for money, and because a database `$sum` on exact decimals needs no conversion. Arithmetic in code still uses integer minor units from `@domain-primitives/money`.

## Key elements
- **`moneyPath(options?)`**: Builds a schema definition from `decimalPath(options)` and adds a custom `money: true` option, which Mongoose keeps on the path. It overrides the validator message to `"<path> must be a finite amount"`, or `"a non-negative amount"` when `options.nonNegative` is set.
- **`MoneyWalkableSchema`** (interface): The minimal structural schema shape needed, which is an `eachPath(callback)` method. The callback receives each path and a type with `options` and an optional embedded `schema`.
- **`moneyPathsOf(schema, prefix?)`**: Returns the dotted path of every field with `options.money === true`. It recurses into embedded schemas (e.g. `refunds.amount`) and lists outer paths first.
- **`padMoneyPaths(serialized, paths, currency)`**: Mutates a plain object in place and pads every amount at the given paths to the currency's places. This is where the wire-format amount string is produced.
- **`padAt`** and **`padAmount`** (internal): `padAt` walks a split path through objects and arrays. `padAmount` calls `padDecimal` only on strings and numbers. Other values are left alone, and an absent key stays absent.

## Relationships
- **`src/domain-primitives/money.ts`**: Supplies `padDecimal(value, currency)`, which does the actual padding.
- **`src/infrastructure/persistence/decimal-field.ts`**: Supplies `decimalPath`, `DecimalPathOptions` and `isWalkable`. `moneyPath` wraps `decimalPath`.
- **`src/infrastructure/persistence/serialize.ts`**: The comments say the serializer does the padding. `MoneyWalkableSchema` is described as a structural counterpart of the serializer's `SerializableSchema`. The file does not show how `serialize.ts` calls these functions.
- **`tests/unit/.../money-field.test.ts`** and **`tests/integration/.../money-field.test.ts`**: Tests for this module.

## Notes
- Padding is applied at serialization because a stored `Decimal128` drops trailing zeros and a `$sum` drops the scale. Nothing upstream is trusted to have kept the scale.
- A value with more places than the currency allows is rounded.
- `padMoneyPaths` takes a single currency for the whole object, so every amount in it is assumed to be priced in that currency.
- Arrays along a path are walked implicitly, so `moneyPathsOf` does not need to mark them.
