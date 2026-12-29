---
source: src/infrastructure/persistence/money-field.ts
source_sha256: ea6b455885afda4bfc8a448c13e6586349c7b9df2ef762d6faf127fe3e91ffc9
context_sha256: 4f9c688f6b61ea528f60ff379abcedd24368a75143ab017d5d19826db11602e2
generated_at: 2026-12-29T05:21:55.922016+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/money-field.ts

## Purpose
Defines "money at rest": an exact decimal (Decimal128) schema field that is flagged as money, so the serializer can pad amounts to the currency's decimal places on the way out. Arithmetic in code stays in integer minor units (`@domain-primitives/money`). Decimal128 is used because MongoDB advises against `double` for money, and stored exactly it lets a database `$sum` stay exact.

## Key elements
- **`moneyPath(options)`**: builds a schema definition from `decimalPath(options)`. It adds a custom `money: true` option, which Mongoose keeps on the path, and replaces the validator message with `<path> must be a non-negative amount` or `<path> must be a finite amount`, depending on `options.nonNegative`.
- **`MoneyWalkableSchema`** (exported interface): the structural minimum `moneyPathsOf` needs from a schema, which is an `eachPath` callback walker.
- **`moneyPathsOf(schema, prefix?)`**: returns the dotted path of every field marked `money: true`. It recurses into embedded schemas (for example `refunds.amount`) and lists outermost paths first.
- **`padMoneyPaths(serialized, paths, currency)`**: mutates a plain object in place. It pads every amount at the given paths to the currency's own places. This is the one place the wire format `"19.90"` is produced. Values past the currency's places round.
- **Internal helpers**:
  - `isWalkableSchema` is a type guard that checks for an `eachPath` function.
  - `padAmount` pads only strings and numbers. Any other value, including an absent field, is left as is.
  - `padAt` walks a split path through objects and arrays and pads whatever sits at the end.

## Relationships
- **`src/domain-primitives/money.ts`**: supplies `padDecimal`, which does the actual padding for a currency.
- **`src/infrastructure/persistence/decimal-field.ts`**: supplies `decimalPath`, `DecimalPathOptions`, and `isWalkable`. `moneyPath` wraps `decimalPath`.
- **`src/infrastructure/persistence/serialize.ts`**: the serializer that pads money on output. The code comments name it as the consumer of `moneyPathsOf` and `padMoneyPaths`, and the `MoneyWalkableSchema` comment refers to its `SerializableSchema`. This file does not import it.
- **Tests**: `tests/unit/infrastructure/persistence/money-field.test.ts` and `tests/integration/persistence/money-field.test.ts` cover this module.

## Notes
- Padding is deliberately repeated at serialization. A stored `Decimal128` drops trailing zeros and a `$sum` drops the scale, so nothing upstream is trusted to have kept it.
- `padMoneyPaths` assumes one currency for the whole serialized object.
- Arrays on a path are walked implicitly, so `moneyPathsOf` does not need to mark them.
- Paths are matched by the `money` option on the schema type. A field is only padded if it was declared with `moneyPath`.
