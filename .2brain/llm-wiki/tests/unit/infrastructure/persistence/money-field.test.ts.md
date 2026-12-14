---
source: tests/unit/infrastructure/persistence/money-field.test.ts
source_sha256: 0e9ccb6eb7ab8534eaff5ec40077385af02ea7d86c161d0e4d9a1975ddbaec25
context_sha256: 6c037b2720091ddafe5caf1724f3c174bd37d87c8efef63e06cdfe047f8d1224
generated_at: 2026-12-14T09:12:17.567385+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/money-field.test.ts

## Purpose
Unit tests for the pure (database-free) half of money handling at rest: converting stored `Decimal128` values back into decimal text, including inside nested documents, and padding money strings to a currency's decimal places. The database-backed half is covered by a separate integration test of the same name.

## Key elements
- **`decimalToString` tests**
  - A `Decimal128` is read by its text, preserving trailing zeros (`'0.30'` stays `'0.30'`).
  - A number is spelled as text (`4` → `'4'`), a string passes through unchanged, and `undefined`/`null` return `undefined`.
- **`stringifyDecimals` tests**
  - Replaces every `Decimal128` in a nested document (including arrays and sub-objects) with its text, mutating in place and returning the same object.
  - A bare `Decimal128` is returned as a string.
  - `ObjectId`, `Date`, numbers and `null` are left untouched (same references).
- **`padMoneyPaths` tests** (table-driven via `it.each`)
  - Pads or trims named paths (`'total'`, `'items.price'`, so dotted paths traverse arrays) to the currency's own decimal places: `EUR` `19.9` → `19.90`, `JPY` `1000.00` → `1000`, `KWD` `1.5` → `1.500`.
  - Only the named paths change; other fields (e.g. `note`) are left as stored.
  - Absent amounts stay absent (no keys are created).

## Relationships
Imports `decimalToString`, `padMoneyPaths` and `stringifyDecimals` from `@infrastructure/persistence/money-field` (`src/infrastructure/persistence/money-field.ts`), the only module under test. No database connection is needed.

## Notes
- `stringifyDecimals` and `padMoneyPaths` are asserted to mutate their input in place; `stringifyDecimals` also returns the same reference.
- Money values are strings throughout, so trailing zeros survive the round trip.
