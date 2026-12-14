---
source: tests/unit/domain-primitives/one-calendar-month-later.test.ts
source_sha256: f9439fbf4e9079b82cc5bcea4374970be870b4127ed680fdd43db4fd895dd761
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T08:55:44.578890+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/one-calendar-month-later.test.ts

## Purpose
Unit tests for `oneCalendarMonthLaterUtc`, which implements the EDPB way of counting a month (Guidelines 01/2022 v2 ¶160, Ex. 32-33). The tests focus on clamping to the end of a shorter month and on rolling over a year boundary.

## Key elements
- `describe('oneCalendarMonthLaterUtc')`: the single suite, built on a parameterized `it.each` table.
- Each table row is `[name, from, expected]`. The test calls `oneCalendarMonthLaterUtc(new Date(from)).toISOString()` and expects the exact `expected` string.
- Cases covered:
  - 5 March 14:30Z gives 5 April 00:00Z (EDPB Ex. 32).
  - 31 August gives 30 September (EDPB Ex. 33).
  - 31 January clamps to 28 February in 2026, and to 29 February in the leap year 2028.
  - 15 December 23:59:59.999Z rolls into 15 January 2027.
  - 31 December gives 31 January 2027.

## Relationships
- Imports `oneCalendarMonthLaterUtc` from `@domain-primitives/time`, which resolves to `src/domain-primitives/time.ts`. That function is the only code under test.

## Notes
- Every expected result is midnight UTC (`T00:00:00.000Z`), whatever the time of day in the input, including `23:59:59.999Z` and `14:30:00Z`.
- Inputs and outputs are compared as UTC ISO strings, so the tests do not depend on the local timezone.
