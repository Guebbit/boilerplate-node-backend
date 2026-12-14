---
source: tests/integration/persistence/money-field.test.ts
source_sha256: 8ea2b4fb5fdbce02569170315a3f6d12e0e9624125c3d484069282d251b0693e
context_sha256: d02e63f476e4b3f6aee2a22c9437e67f53f2511949c7cbfa11a595ea12b3d34b
generated_at: 2026-12-14T08:40:35.676937+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/money-field.test.ts

## Purpose
Integration tests that exercise the money-at-rest persistence layer (`money-field`) against a real database. They cover what a mock cannot: that values are stored as `Decimal128`, that every read path returns decimal text, that serialization pads to the currency's scale, that database `$sum` is exact, and that validation refuses bad amounts. A throwaway scratch model carries the plugin, so the behavior under test belongs to the plugin and not to any domain module.

## Key elements
- `Probe` / `probeSchema` / `probeModel` (`MoneyProbe`): scratch model with a `currency` (default `EUR`), a required non-negative `amount`, a non-negative `refunded` (default `'0'`), and nested `lines[].price` (required, negatives allowed).
- `serialize`: the result of `applySerialization(probeSchema)`, called directly on lean results and aggregate output.
- `stored(id)`: reads the raw document through the collection, bypassing Mongoose.
- `describe('a money field')`:
  - Storage and read-back: the stored value is `Decimal128`, and a hydrated read returns text.
  - Lean read, lean `findOneAndUpdate` and `toJSON` all return text.
  - `$sum` of `0.10` + `0.20` gives exactly `0.30`, and `toMinorUnits` turns it into `30`.
  - Validation: a negative `amount` is rejected with a `non-negative` message that names the path. `NaN` and `Infinity` are rejected. A negative nested `price` is accepted.
- `describe('the canonical wire spelling')`:
  - A table test for EUR, JPY and KWD. It checks that `toJSON` and serialized lean reads pad the stored value and a `$inc` result to the currency's decimal places.
  - A summed total (`0.3`) is serialized as `0.30` for EUR.

## Relationships
- `@infrastructure/persistence/money-field`: supplies `moneyPath` (field definition with `required`, `nonNegative` and `default` options) and `moneyPlugin`, the code under test.
- `@infrastructure/persistence/serialize`: supplies `applySerialization`, which pads amounts to the currency's scale in `toJSON` and in the returned serializer function.
- `@domain-primitives/money`: supplies `toMinorUnits`, used to convert the aggregated `Decimal128` to integer minor units.
- `@tests/setup-test-db`: `setupTestDb()` is called at module level to provide the real database connection.

## Notes
- `$inc` drops trailing zeros from the stored `Decimal128`, so the padding tests deliberately update through `$inc`.
- The tests insert into the shared `MoneyProbe` collection. The aggregate tests assume it holds only the rows they create, so they depend on `setupTestDb` isolating or cleaning between tests.
- `nonNegative` is a per-path option: a nested `price` can be negative (a discount line), but the finite-number check applies to every money path.
