---
source: tests/unit/scripts/ci/unpushed.test.ts
source_sha256: 84fa631cb9a210a9d7a72cdb6b1710423677b6e0d67db46efe61b6deca466668
context_sha256: 5c5b2f983bf72fe1adeeb12fee02f4688334b81bfa17db4a6c69c3b2f69d6540
generated_at: 2026-12-19T04:48:11.558782+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/unpushed.test.ts

## Purpose
Unit tests for `unpushedWarning` from `scripts/ci/unpushed.ts`. They pin down when a warning is raised about commits that exist locally but not on origin: only once the oldest such commit is at least 24 hours old.

## Key elements
- `NOW`: fixed reference time (`2026-12-16T12:00:00Z`, in ms) passed to every call, so the tests don't depend on the real clock.
- `hoursAgo(hours)`: helper that returns a commit timestamp in epoch **seconds**, `hours` before `NOW`.
- `describe('unpushedWarning')` cases:
  - An empty list yields no warning (`toBeUndefined()`).
  - Commits at 23.9 h and 1 h yield no warning (`toBeUndefined()`), because the oldest is under 24 h.
  - Commits at 30 h, 24 h and 1 h return exactly `'3 commit(s) not on origin, the oldest 30 h old: push the branch.'`.
  - Input order doesn't matter. `[1 h, 25 h]` still reports "the oldest 25 h old".

## Relationships
- Imports `unpushedWarning` from `scripts/ci/unpushed.ts`, which is the only unit under test.
- Its call shape is `unpushedWarning(commitTimesInSeconds, nowInMs)`, returning a string or no value (asserted via `toBeUndefined()`).

## Notes
- Commit times are in seconds, while `NOW` is in milliseconds. `hoursAgo` does the conversion.
- The 24 h threshold is inclusive. A commit exactly 24 h old is part of a warning case, but the case's 30 h commit is what makes the warning fire. The only below-threshold case uses 23.9 h.
- The warning message embeds the total commit count and the age of the oldest commit in hours.
