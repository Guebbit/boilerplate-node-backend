---
source: tests/unit/domain-primitives/format-money.test.ts
source_sha256: ecf3a281ee239e0787e725f41d69f1936a2dcc17246f7937643705ecab47066e
context_sha256: e9576d90be1b25d5be9c6079d20170cb5eaf3ba5b7d5e60e3a595751a8a0e009
generated_at: 2026-12-14T08:55:16.038830+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/format-money.test.ts

## Purpose
Unit tests for `formatMoney` from `@domain-primitives/money`. The file header says the number of decimal places comes from the pinned ISO 4217 table rather than the runtime's CLDR data, and the tests check that behavior.

## Key elements
- `describe('formatMoney')`: a single suite with five cases, all calling `formatMoney(locale, amount, currency)`.
- Two-place currency: `formatMoney('en', 19.9, 'EUR')` gives `'€19.90'`.
- Zero-place currency: `formatMoney('en', 1500, 'JPY')` gives `'¥1,500'`.
- Three-place currency: `formatMoney('en', 1.5, 'KWD')` gives `'KWD\u00A01.500'`.
- CLDR disagreement: `formatMoney('en', 1000, 'IQD')` gives `'IQD\u00A01,000.000'`, so IQD keeps three places per the pinned table.
- Locale formatting: `formatMoney('it', 12_345.5, 'EUR')` gives `'12.345,50\u00A0€'`, with Italian separators and the symbol placed after the amount.

## Relationships
- Imports and exercises only `formatMoney` from `src/domain-primitives/money.ts`, through the `@domain-primitives/money` path alias. It is the only file under test.

## Notes
- Expected strings use a non-breaking space (`\u00A0`) between the amount and the currency code or symbol, where the locale puts one. Plain-space comparisons would fail.
- The IQD case is the one that pins the "pinned table over CLDR" rule. The comment on the test says CLDR disagrees for IQD.
- `formatMoney` takes the locale as its first argument, then the amount, then the currency code.
