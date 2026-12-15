---
source: tests/unit/domain-primitives/one-calendar-month-later.test.ts
source_sha256: f9439fbf4e9079b82cc5bcea4374970be870b4127ed680fdd43db4fd895dd761
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T13:37:21.221346+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/one-calendar-month-later.test.ts

## Purpose
Unit tests for `oneCalendarMonthLaterUtc`, which implements the EDPB way of counting a month (Guidelines 01/2022 v2 ¶160, Examples 32–33). The tests focus on clamping to a shorter month and on year rollover.

## Key elements
- `describe('oneCalendarMonthLaterUtc')`: the single suite. It uses one `it.each` table, and each row is `[name, from, expected]`.
- Each case passes `new Date(from)` to `oneCalendarMonthLaterUtc` and compares `.toISOString()` with the expected string.
- Cases covered:
  - 5 March 14:30 gives `2026-04-05T00:00:00.000Z` (EDPB Ex. 32).
  - 31 August gives 30 September (EDPB Ex. 33).
  - 31 January clamps to 28 February (2026).
  - 31 January clamps to 29 February in the leap year 2028.
  - 15 December 23:59:59.999 rolls into `2027-01-15`.
  - 31 December gives 31 January 2027.

## Relationships
- Imports `oneCalendarMonthLaterUtc` from `@domain-primitives/time`, which resolves to `src/domain-primitives/time.ts`. That function is the only code under test.

## Notes
- Every expected result is at `00:00:00.000Z`, whatever the time of day in the input. In the 5 March case the input time is 14:30 and the expected output is midnight UTC.
- Inputs are given as UTC ISO strings, and outputs are compared as UTC ISO strings.
