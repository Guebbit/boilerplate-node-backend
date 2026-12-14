---
source: tests/unit/domain-primitives/end-of-utc-day.test.ts
source_sha256: d681fc3b5990250d3fc3fd63c4acfce977d3566b56e7d7aa859aa7eb1f7f3275
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T08:55:11.668334+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/end-of-utc-day.test.ts

## Purpose
Unit tests for `endOfUtcDay`, which returns the last instant (23:59:59.999 UTC) of the UTC date that a given instant falls on. The tests focus on the day boundary: instants just after midnight and just before it must resolve to the same closing millisecond.

## Key elements
- **Parametrized `it.each` test** — feeds three instants on 2026-03-05 (`00:00:00.000Z`, `12:00:00.000Z`, `23:59:59.999Z`) and expects each to yield `2026-03-05T23:59:59.999Z`.
- **Rollover test** — checks that `2026-12-31T08:00:00Z` maps to `2026-12-31T23:59:59.999Z` (year end), and that `2028-02-29T08:00:00Z` maps to `2028-02-29T23:59:59.999Z` (leap day).

## Relationships
- Imports `endOfUtcDay` from `@domain-primitives/time` (`src/domain-primitives/time.ts`), the only unit under test. Results are compared via `.toISOString()`.

## Notes
- Assertions are on ISO strings, so they check the exact UTC millisecond rather than local-time behavior.
- The test uses the global `describe`/`it`/`expect` with no explicit imports, so it relies on the test runner's globals.
- Per the header comment, the function represents "the last instant of the date a deadline prints."
