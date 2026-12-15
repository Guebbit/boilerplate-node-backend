---
source: tests/unit/infrastructure/persistence/money-field.test.ts
source_sha256: 0e9ccb6eb7ab8534eaff5ec40077385af02ea7d86c161d0e4d9a1975ddbaec25
context_sha256: 6c037b2720091ddafe5caf1724f3c174bd37d87c8efef63e06cdfe047f8d1224
generated_at: 2026-12-14T13:56:06.441683+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/money-field.test.ts

## Purpose
Unit tests for the pure, database-free half of money storage: turning stored `Decimal128` values (at any nesting depth) back into decimal text, and re-spelling money strings at a currency's own decimal places. The database half is covered by a separate integration test of the same name.

## Key elements
- **`decimalToString` tests**
  - A `Decimal128` is read by its text, and trailing zeros are kept (`'0.30'` stays `'0.30'`).
  - A number is spelled as text (`4` → `'4'`).
  - A string passes through unchanged.
  - `undefined` and `null` return `undefined`.
- **`stringifyDecimals` tests**
  - Replaces every `Decimal128` in a nested document, including inside arrays and sub-objects. It mutates in place and returns the same object.
  - A bare `Decimal128` returns its text.
  - `ObjectId`, `Date`, numbers and `null` are left untouched, and the same references are kept.
- **`padMoneyPaths` tests**
  - A table-driven `it.each` over `EUR`, `JPY` and `KWD` checks that amounts are formatted to the currency's own number of places:
    - `'19.9'` becomes `'19.90'` for EUR.
    - `'1000'` and `'1000.00'` become `'1000'` for JPY.
    - `'1.5'` becomes `'1.500'` for KWD.
  - Only the named paths (`'total'`, `'items.price'`) are changed. The path `items.price` reaches into every array element, and an unlisted field (`note`) is left as stored.
  - An absent amount stays absent, and no key is added.

## Relationships
- Imports `decimalToString`, `padMoneyPaths` and `stringifyDecimals` from `@infrastructure/persistence/money-field` (`src/infrastructure/persistence/money-field.ts`). That module is the only unit under test.
- Uses mongoose `Types` (`Decimal128`, `ObjectId`) to build the inputs.

## Notes
- `stringifyDecimals` and `padMoneyPaths` are asserted to modify their input in place rather than return a copy.
- Currency decimal places are checked only through the three sample currencies. The test does not show where the precision rules come from.
