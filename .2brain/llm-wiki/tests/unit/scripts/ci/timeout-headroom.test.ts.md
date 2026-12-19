---
source: tests/unit/scripts/ci/timeout-headroom.test.ts
source_sha256: 6244f8c1a92c211021c5cef98ad1a0862b0e72951c4667828c3e9c1c353552fe
context_sha256: 3a509e1b4dc836f95f3ecb7e9b879e7e278c3b86341be96bb55c66cf2047015e
generated_at: 2026-12-19T04:48:02.840927+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/timeout-headroom.test.ts

## Purpose
Unit tests for `scripts/ci/timeout-headroom.ts`, which builds a weekly table of CI jobs by how close their run time is to their configured `timeout-minutes`. The tests cover which jobs get listed and which get flagged.

## Key elements
- `job(name, minutes)`: helper that builds one job record from one run.
- `row(jobName, share)`: helper that builds a headroom row for `ci.yml`. It uses a 100-minute cap, and `medianMinutes` is `share * 100`.
- `describe('median')`: checks the middle value of an odd list and the mean of the middle two of an even list.
- `describe('timeoutsIn')`:
  - Reads plain `timeout-minutes` values per job from workflow text and returns a map, e.g. `gate -> 120`.
  - Skips jobs with no timeout and jobs whose timeout is a `${{ ... }}` expression.
  - Returns an empty map for text that is not a workflow.
- `describe('headroomRows')`:
  - Takes the median across runs of the longest matrix cell per run. The example is `scan (a)` and `scan (b)`, with run maxima 10, 14 and 12, giving a median of 12. Against a 20-minute cap that is a share of 0.6.
  - Does not match a job whose name merely starts like another (`scanner` is not `scan`).
- `describe('headroomTable')`:
  - Lists jobs at 50% of their cap or more, with the largest share first.
  - Flags jobs at 75% or more with `⚠`.
  - Omits jobs below 50% (0.49 is left out).
  - When nothing qualifies, the output contains "No job runs at 50 %".

## Relationships
Imports `median`, `timeoutsIn`, `headroomRows` and `headroomTable` from `scripts/ci/timeout-headroom.ts` and tests them directly. It touches no other modules.

## Notes
- Table rows have the format `| workflow | job | median | timeout | share % [⚠] |`, with the median shown to one decimal. The test slices off the first two lines, which are the header and separator, before comparing rows.
- Boundaries are inclusive: exactly 0.5 is listed and exactly 0.75 is flagged.
