---
source: tests/unit/domain-primitives/format-money.test.ts
source_sha256: ecf3a281ee239e0787e725f41d69f1936a2dcc17246f7937643705ecab47066e
context_sha256: e9576d90be1b25d5be9c6079d20170cb5eaf3ba5b7d5e60e3a595751a8a0e009
generated_at: 2026-12-14T13:36:49.975030+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/format-money.test.ts

## Purpose
Unit tests for `formatMoney` from the money domain primitive. They check that the number of decimal places for each currency comes from the pinned ISO 4217 table, not from the runtime's CLDR data. They also check that the output follows the locale's formatting conventions.

## Key elements
- `describe('formatMoney')` holds five cases. Each calls `formatMoney(locale, amount, currencyCode)` and checks the exact string it returns:
  - **Two-place currency:** `formatMoney('en', 19.9, 'EUR')` returns `€19.90`.
  - **Zero-place currency:** `formatMoney('en', 1500, 'JPY')` returns `¥1,500`.
  - **Three-place currency:** `formatMoney('en', 1.5, 'KWD')` returns `KWD 1.500`. The space is a non-breaking space (`\u00A0`).
  - **CLDR disagreement:** `formatMoney('en', 1000, 'IQD')` returns `IQD 1,000.000`. IQD keeps its three places because the pinned table says so, even where CLDR differs.
  - **Locale formatting:** `formatMoney('it', 12_345.5, 'EUR')` returns `12.345,50 €`. This uses `.` as the thousands separator, `,` as the decimal separator, and a non-breaking space before the symbol.

## Relationships
- It imports `formatMoney` from `@domain-primitives/money`, which resolves to `src/domain-primitives/money.ts`. That is the only code under test.

## Notes
- The expected strings contain non-breaking spaces (`\u00A0`), written as escapes in some cases and as literal characters in the Italian case. The exact characters matter for the assertions.
- The `IQD` test is a regression guard. It would fail if the implementation used the runtime's CLDR currency digits instead of the pinned table.
- The tests use globals (`describe`, `it`, `expect`) with no imports, so they rely on a test runner that provides them.
