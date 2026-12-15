---
source: tests/unit/domain-primitives/day-in-zone.test.ts
source_sha256: 90506cc41515c76cf7fd4f02ff1bb07649a0666aef2aeecd6690dd50446e8a15
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T13:36:39.972612+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/day-in-zone.test.ts

## Purpose
Unit tests for `dayInZone`, the domain primitive that determines which calendar day an instant falls on in a given IANA time zone. The file's focus is the day boundary: the same instant can be one day in UTC and a different day in the site's zone, so rules that group by day must use the zone-aware value.

## Key elements
- `describe('dayInZone')` contains three cases:
  - **Europe/Rome, ahead of UTC:** `2026-01-04T23:30:00Z` returns `'2026-01-05'`. The test first checks that the UTC date of the same instant is `'2026-01-04'`.
  - **America/New_York, behind UTC:** `2026-01-05T04:30:00Z` returns `'2026-01-04'`, so the local day is still the 4th after UTC has moved on.
  - **UTC:** `2026-03-07T12:00:00Z` returns `'2026-03-07'`. This case checks that single-digit months and days are zero-padded.

## Relationships
- Imports `dayInZone` from `@domain-primitives/time`, which resolves to `src/domain-primitives/time.ts`. That function is the only code under test.

## Notes
- The output format is a `YYYY-MM-DD` string.
- The tests use fixed instants in January and March 2026. They cover one zone ahead of UTC, one behind, and UTC itself. They do not cover any other zones or date boundaries.
