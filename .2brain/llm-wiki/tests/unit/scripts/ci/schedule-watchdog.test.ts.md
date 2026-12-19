---
source: tests/unit/scripts/ci/schedule-watchdog.test.ts
source_sha256: a31afb5e8380e13ce399c071177d65d078a61f73bb1486801c43f4f303fa44d1
context_sha256: a3ff69e9daf69e62fcf7033971bb21011c2d73014ed53c2e1eda8c311d7395fd
generated_at: 2026-12-19T04:47:56.569456+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/schedule-watchdog.test.ts

## Purpose
Unit tests for `scripts/ci/schedule-watchdog.ts`. They pin down which scheduled GitHub workflows the watchdog reports as having stopped running, and which it deliberately ignores.

## Key elements
- `NOW`: a fixed reference time, `2026-12-16T12:00:00Z`. Every case is judged at this moment, so the tests don't depend on the real clock.
- `daysAgo(days)`: returns an ISO timestamp that many days before `NOW`.
- `workflow(overrides)`: builds a healthy `WatchedWorkflow`. Its defaults are repo `Guebbit/example`, a workflow path of `audit.yml`, state `active`, created 200 days ago, `weekly: true` and a last scheduled run 3 days ago. Each test overrides only the fields it cares about.
- `describe('hasWeeklyCron')` tests the cron detection:
  - It returns true when any cron in the list fires on a weekday, whatever its position.
  - It returns false for a monthly-only cron, a workflow with no cron, and an empty string.
- `describe('scheduleProblems')` covers these cases:
  - **Reported:**
    - State `disabled_inactivity`, whether or not the workflow is weekly. The message contains "disabled it for inactivity".
    - A weekly workflow whose last run was 9 days ago. The message contains "no scheduled run in 8 days".
    - A weekly workflow that has never run. The message contains "last: never".
  - **Not reported (returns `[]`):**
    - A weekly workflow that last ran 7 days ago.
    - A non-weekly workflow with a 25-day-old run.
    - A workflow created 3 days ago with no run yet.
    - A workflow with state `disabled_manually`, even with a 90-day-old run.

## Relationships
- It imports `hasWeeklyCron`, `scheduleProblems` and the `WatchedWorkflow` type from `scripts/ci/schedule-watchdog.ts`, and tests only those.
- `scheduleProblems(workflows, now)` returns an array of problem strings. Each reported case yields exactly one entry.

## Notes
- The tests show the staleness cutoff: a 7-day-old run is fine and a 9-day-old run is reported. The message says "8 days", so the threshold appears to be 8.
- The "new workflow" case uses a creation age of 3 days, but the tests don't show where the grace period ends.
