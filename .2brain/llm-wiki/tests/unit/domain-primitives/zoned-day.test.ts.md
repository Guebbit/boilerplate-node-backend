---
source: tests/unit/domain-primitives/zoned-day.test.ts
source_sha256: 4c45410fbdf43d16dc65bd75e98854a37ab3d4e01b058b79ce893370dee98efa
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T08:55:54.590681+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/zoned-day.test.ts

## Purpose
Unit tests for the day-boundary helpers in `@domain-primitives/time`. They check that the start of a calendar day on the site's wall clock resolves to the correct UTC instant in different zones. This includes DST days of 23 or 25 hours and a zone whose midnight does not exist.

## Key elements
- **`describe('zonedStartOfDay')`**: Covers the numeric form `zonedStartOfDay(year, month, day, zone)`.
  - Europe/Rome midnight is 23:00Z in winter and 22:00Z in summer.
  - Days around Rome's 2026-03-29 spring-forward and 2026-10-25 fall-back land on the correct edge.
  - America/New_York, Asia/Kolkata (half-hour offset) and UTC are handled.
- **`describe('zonedStartOfDay in a zone whose midnight does not exist')`**: Uses America/Santiago on 2026-09-06, where 00:00–00:59 is skipped.
  - The result is the first instant after the gap, `2026-09-06T04:00:00.000Z`.
  - `dayInZone` reads that instant back as `2026-09-06`.
  - The neighbouring days 09-05 and 09-07 keep their ordinary midnights.
- **`describe('startOfDayInZone')`**: Covers the string form `startOfDayInZone('YYYY-MM-DD', zone)`.
  - A plain winter day in Rome is checked.
  - The two Rome DST-edge days give the same instants as the numeric form.
  - A round-trip through `dayInZone` is checked for the days either side of each Rome DST change.

## Relationships
Imports `dayInZone`, `startOfDayInZone` and `zonedStartOfDay` from `src/domain-primitives/time.ts` (via the `@domain-primitives/time` alias). That module is the only code under test. `dayInZone` is used both as the inverse for the round-trip assertions and to confirm the Santiago gap result still reads as that day.

## Notes
- All expectations are fixed ISO UTC strings for 2026 dates, so they depend on the 2026 tz database rules for Rome and Santiago.
- Rome's changes both occur at 01:00 UTC, which is why only the day of the change is 23 or 25 hours long and the edge stays at local midnight.
- Test assertions rely on `Date#toISOString()`, so the helpers return `Date` objects.
