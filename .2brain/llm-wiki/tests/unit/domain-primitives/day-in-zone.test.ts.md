---
source: tests/unit/domain-primitives/day-in-zone.test.ts
source_sha256: 90506cc41515c76cf7fd4f02ff1bb07649a0666aef2aeecd6690dd50446e8a15
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T08:55:07.742383+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/day-in-zone.test.ts

## Purpose
Unit tests for `dayInZone`, the helper that returns the calendar day (as a `YYYY-MM-DD` string) that a calendar rule groups an instant under. The tests focus on the day boundary: the same instant can fall on different days in UTC and in a site's time zone.

## Key elements
- `describe('dayInZone')` with three cases:
  - **Rome ahead of UTC:** `2026-01-04T23:30:00Z` is still the 4th in UTC, but `dayInZone(..., 'Europe/Rome')` returns `'2026-01-05'`. The test also asserts the UTC ISO date is `2026-01-04`.
  - **New York behind UTC:** `2026-01-05T04:30:00Z` returns `'2026-01-04'` for `'America/New_York'`, although UTC has already moved to the 5th.
  - **UTC identity:** `2026-03-07T12:00:00Z` in `'UTC'` returns `'2026-03-07'`, which checks zero-padding of single-digit month and day.

## Relationships
- Imports `dayInZone` from `@domain-primitives/time`, which resolves to `src/domain-primitives/time.ts`. That function is the only code under test.

## Notes
- All test dates are in January or March 2026. No DST transition is exercised.
- The inputs are fixed `Date` instants, so the tests do not depend on the machine's local time zone.
