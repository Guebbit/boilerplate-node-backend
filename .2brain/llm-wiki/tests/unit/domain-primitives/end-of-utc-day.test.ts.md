---
source: tests/unit/domain-primitives/end-of-utc-day.test.ts
source_sha256: d681fc3b5990250d3fc3fd63c4acfce977d3566b56e7d7aa859aa7eb1f7f3275
context_sha256: 4fac000b488aba9611c7b9b2cff0e1dc8f4795a9c8e9e6ab7f085d854bf2f43e
generated_at: 2026-12-14T13:36:44.565673+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/domain-primitives/end-of-utc-day.test.ts

## Purpose
Unit tests for `endOfUtcDay`, which returns the last instant (23:59:59.999 UTC) of the UTC date that a deadline prints. The tests focus on the day boundary: an instant just after midnight and one just before it must map to the same closing millisecond.

## Key elements
- **Parameterized test (`it.each`)**: feeds three instants on 2026-03-05 (`00:00:00.000Z`, `12:00:00.000Z`, `23:59:59.999Z`). Each must produce `2026-03-05T23:59:59.999Z`. The last case confirms the function leaves an already-final millisecond unchanged.
- **Rollover test**: checks that `2026-12-31T08:00:00Z` gives `2026-12-31T23:59:59.999Z` (month and year end). It also checks that `2028-02-29T08:00:00Z` gives `2028-02-29T23:59:59.999Z` (leap day). Both stay on the same date.

## Relationships
- Imports `endOfUtcDay` from `@domain-primitives/time` (`src/domain-primitives/time.ts`), the only unit under test. It uses the path alias, not a relative path.

## Notes
- Assertions compare `toISOString()` output, so the expected values are UTC strings.
- Inputs are built with `new Date(...)` from ISO strings that include a `Z` suffix, so the tests do not depend on the machine's time zone.
