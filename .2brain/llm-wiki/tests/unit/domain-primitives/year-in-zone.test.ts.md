---
source: tests/unit/domain-primitives/year-in-zone.test.ts
source_sha256: b22aa653b168577e17bb7910c95f471b3af71ac9f3256c4d91fc1159afed53d1
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T08:55:48.594948+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/year-in-zone.test.ts

## Purpose
Unit tests for `yearInZone`, which returns the year a numbered series is cut at. The tests focus on the year boundary: the same instant can fall in different calendar years in UTC and in the site's time zone.

## Key elements
- `describe('yearInZone')` with three cases:
  - **Rome, ahead of UTC:** `2026-12-31T23:30:00Z` is still 2026 in UTC, but `yearInZone(..., 'Europe/Rome')` returns 2027.
  - **New York, behind UTC:** `2027-01-01T04:30:00Z` is already 2027 in UTC, but `yearInZone(..., 'America/New_York')` returns 2026.
  - **Away from the boundary:** `2026-06-15T12:00:00Z` with `'UTC'` returns 2026.
- The first two cases also assert `getUTCFullYear()` on the instant, so the test shows that the UTC year and the zone year differ.

## Relationships
- Imports `yearInZone` from `@domain-primitives/time`, which resolves to `src/domain-primitives/time.ts`. That is the only unit under test.

## Notes
- `yearInZone` takes a `Date` and an IANA zone name string, and returns a number.
- The tests use fixed UTC instants, so they do not depend on the machine's local time zone.
- Neither a leap-year case nor a DST case is tested.
- `describe`, `it` and `expect` are used without imports, so they come from global test-runner configuration.
