---
source: tests/unit/domain-primitives/zoned-day.test.ts
source_sha256: 4c45410fbdf43d16dc65bd75e98854a37ab3d4e01b058b79ce893370dee98efa
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T13:37:34.172568+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/zoned-day.test.ts

## Purpose
Unit tests for the day-edge helpers in `@domain-primitives/time`. They check that the start of a calendar day on the site's wall clock is computed correctly: the same instant falls on different days in different zones, and DST days of 23 or 25 hours must not shift the edge.

## Key elements
- **`describe('zonedStartOfDay')`**: checks numeric `(year, month, day, zone)` input.
  - Europe/Rome midnight is `23:00Z` the previous day in winter and `22:00Z` in summer.
  - The 2026 Rome spring-forward (03-29) and fall-back (10-25) days land on the correct side of the change.
  - America/New_York, Asia/Kolkata (half-hour offset) and UTC give the expected offsets.
- **`describe('zonedStartOfDay in a zone whose midnight does not exist')`**: covers America/Santiago on 2026-09-06, where 00:00–00:59 is skipped.
  - The result is the first instant after the gap, `04:00Z`.
  - `dayInZone` still reads that instant as `2026-09-06`.
  - The neighbouring days (09-05 and 09-07) keep their ordinary midnights.
- **`describe('startOfDayInZone')`**: checks the string form (`'YYYY-MM-DD'`, zone).
  - A plain day returns that day's start in the zone.
  - Both Rome DST edges give the same instants as the numeric form.
  - For the days around each change, `dayInZone(startOfDayInZone(day, zone), zone)` returns the original day.

## Relationships
- Imports `zonedStartOfDay`, `startOfDayInZone` and `dayInZone` from `src/domain-primitives/time.ts` through the `@domain-primitives/time` alias. All three are tested against the real implementation, with no mocks.
- `dayInZone` is the inverse used for round-trip assertions. It is not tested directly in this file.

## Notes
- Expected values are hard-coded UTC ISO strings for 2026 dates and the zones' 2026 DST rules.
- `describe`, `it` and `expect` are used without imports, so the test runner must provide them as globals.
- The Santiago case is the one where local midnight does not exist. The expected behaviour is "first valid instant of that day", not an instant on the previous day.
