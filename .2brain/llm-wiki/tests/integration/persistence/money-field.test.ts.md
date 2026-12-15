---
source: tests/integration/persistence/money-field.test.ts
source_sha256: 8ea2b4fb5fdbce02569170315a3f6d12e0e9624125c3d484069282d251b0693e
context_sha256: d02e63f476e4b3f6aee2a22c9437e67f53f2511949c7cbfa11a595ea12b3d34b
generated_at: 2026-12-14T13:14:15.902107+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/money-field.test.ts

## Purpose
Integration tests that run the money-at-rest persistence layer (`persistence/money-field`) against a real database. They check what a mock can't: that values are stored as `Decimal128`, that every read path returns decimal text, that serialization pads to the currency's decimal places, that database `$sum` is exact, and that validation rejects bad amounts. A throwaway scratch model carries the plugin, so the tests cover the plugin itself rather than any one module.

## Key elements
- `Probe` / `probeSchema`: the scratch document shape and schema. It has `currency` (default `'EUR'`), a required non-negative `amount`, a non-negative `refunded` (default `'0'`), and nested `lines[].price`. `price` is required but may be negative.
- `probeSchema.plugin(moneyPlugin)` and `applySerialization(probeSchema)`: wire up the plugin and the serializer. The returned `serialize` function is used on lean results and aggregate output.
- `probeModel`: the `MoneyProbe` model.
- `stored(id)`: reads the raw document through the native collection, bypassing Mongoose.
- `describe('a money field')`:
  - The stored value has BSON type `Decimal128` and hydrates back to text.
  - Lean reads, a lean `findOneAndUpdate` and `toJSON` all return strings.
  - `$sum` of `0.10` and `0.20` gives exactly `0.30`, and `toMinorUnits(..., 'EUR')` gives `30`.
  - A negative `amount` is refused with a message matching `/non-negative/` and `/amount must be/`. `NaN` is refused.
  - A negative nested `price` is accepted, but `Infinity` is refused.
- `describe('the canonical wire spelling')`:
  - A table test over EUR, JPY and KWD (2, 0 and 3 decimal places). It checks `toJSON` and `serialize` of a lean read for the stored amount, the nested price, and a `$inc`-written `refunded`.
  - A test that a `$sum` total of `0.1 + 0.2` (`0.3`) serializes as `0.30` for EUR.

## Relationships
- `src/infrastructure/persistence/money-field.ts`: supplies `moneyPath` (field definition with `required`, `nonNegative` and `default` options) and `moneyPlugin`, which are the units under test.
- `src/infrastructure/persistence/serialize.ts`: supplies `applySerialization`, which gives `toJSON` behavior and the standalone `serialize` function.
- `src/domain-primitives/money.ts`: supplies `toMinorUnits`, used to convert the summed `Decimal128` to integer cents.
- `tests/support/setup-test-db.ts`: `setupTestDb()` (imported as `@tests/setup-test-db`) is called at the top level to provide the real database.

## Notes
- The model name `MoneyProbe` is registered globally with Mongoose, so no other test should reuse it.
- `$inc` writes a `Decimal128` with no trailing zeros. The padding tests rely on `toJSON` and `serialize` restoring the currency's scale.
- The two non-negative checks are separate: `amount` and `refunded` carry `nonNegative`, but nested `price` does not. That is why only the finite check rejects `Infinity` there.
- The test asserts that the validation message names the real path (`amount must be`) rather than a literal `{PATH}` token.
