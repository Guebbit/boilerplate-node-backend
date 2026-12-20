---
type: reference
audience: [developer]
---

# The CI calendar

Every scheduled workflow of the backend and the frontend, on one page: the day, the hour (UTC) and
the tier it checks out. Each cron is a literal in its own workflow file, and the files are the
source: this page is read from `git grep -n "cron:" -- .github/workflows`, never the other way round.
What a cron does is in the page of its suite ([The suites](./testing-and-docs.md)); which tier
it checks out is in [CI across the tier repositories](./fork-tiers.md#what-runs-where).

## The crons today

### Backend (`boilerplate-node-backend`)

| Workflow                | Empty (`main`) | Core (`SCHEDULE_CORE`) | Shop          |
| ----------------------- | -------------- | ---------------------- | ------------- |
| `fuzz.yml`              | `7 0 * * 2,5`  | `37 0 * * 2,5`         | `7 0 * * 3,6` |
| `k8s-rig.yml`           | `7 1 * * 2`    | `47 1 * * 2`           | `7 1 * * 3`   |
| `dependency-drill.yml`  | `27 2 * * 2`   | `57 2 * * 2`           | `27 2 * * 3`  |
| `codeql.yml`            | `7 1 * * 5`    | `22 1 * * 5`           | `7 1 * * 6`   |
| `audit.yml`             | `37 1 * * 5`   | `42 1 * * 5`           | `37 1 * * 6`  |
| `image-scan.yml`        | `52 1 * * 5`   | `22 2 * * 5`           | `52 1 * * 6`  |
| `pending-updates.yml`   | `52 2 * * 5`   | `57 2 * * 5`           | `52 2 * * 6`  |
| `mutation.yml` (sweep)  | `7 0 1 * *`    | `7 0 4 * *`            | `7 0 9 * *`   |
| `schedule-watchdog.yml` | `7 6 * * 0`    | none                   | `7 6 * * 0`   |

### Frontend (`boilerplate-vue-frontend`)

| Workflow               | Empty (`main`) | Core (`SCHEDULE_CORE`) | Shop                              |
| ---------------------- | -------------- | ---------------------- | --------------------------------- |
| `e2e-live`             | `7 3 * * 2,5`  | `7 5 * * 2,5`          | `7 3 * * 3,6`                     |
| `lighthouse`           | `7 4 * * 2,5`  | `37 6 * * 2,5`         | `7 4 * * 3,6`                     |
| `visual`               | `30 2 * * 2,5` | `30 8 * * 2,5`         | `30 2 * * 3,6` and `30 8 * * 2,5` |
| `codeql.yml`           | `7 6 * * 5`    | `12 6 * * 5`           | `7 6 * * 6`                       |
| `audit.yml`            | `17 6 * * 5`   | `22 6 * * 5`           | `17 6 * * 6`                      |
| `image-scan.yml`       | `27 6 * * 5`   | `42 6 * * 5`           | `27 6 * * 6`                      |
| `mutation.yml` (sweep) | `7 3 1 * *`    | `7 3 4 * *`            | `7 3 9 * *`                       |

Day of week: `0` Sunday, `2` Tuesday, `3` Wednesday, `5` Friday, `6` Saturday. The monthly sweeps run
at 00:07 in the backend and 03:07 in the frontend, the same day.

## The week

Tuesday and Friday carry the empty and core runs. The backend block comes first, the frontend block after it.

```mermaid
gantt
    title A Friday (UTC): empty, then core
    dateFormat HH:mm
    axisFormat %H:%M
    section Backend
    fuzz (empty)          :00:07, 20m
    fuzz (core)           :00:37, 20m
    codeql (empty)        :01:07, 15m
    codeql (core)         :01:22, 15m
    audit (empty)         :01:37, 5m
    audit (core)          :01:42, 5m
    image-scan (empty)    :01:52, 30m
    image-scan (core)     :02:22, 30m
    pending-updates (empty) :02:52, 5m
    pending-updates (core)  :02:57, 5m
    section Frontend
    visual (empty)        :02:30, 20m
    e2e-live (empty)      :03:07, 60m
    lighthouse (empty)    :04:07, 30m
    e2e-live (core)       :05:07, 60m
    codeql (empty)        :06:07, 5m
    codeql (core)         :06:12, 5m
    audit (empty)         :06:17, 5m
    audit (core)          :06:22, 5m
    image-scan (empty)    :06:27, 15m
    lighthouse (core)     :06:37, 30m
    image-scan (core)     :06:42, 15m
    visual (core)         :08:30, 20m
```

The bars show where each run starts; their lengths are drawn for reading, not measured. On a Tuesday the
backend runs `fuzz`, `k8s-rig` and `dependency-drill`, the frontend `visual`, `e2e-live` and `lighthouse`.
Sunday 06:07 is the schedule watchdog.

## The month

```mermaid
gantt
    title The sweeps (day of the month)
    dateFormat YYYY-MM-DD
    axisFormat %d
    section Empty
    backend then frontend sweep :2026-01-01, 1d
    section Core
    backend then frontend sweep :2026-01-04, 1d
    section Shop
    backend then frontend sweep :2026-01-09, 1d
```

A sweep lasts hours to days; the bar marks only the day it starts. How a sweep is run, tuned and
read is in [Mutation: commands and sweeps](./mutation-testing-sweeps.md).

## The concurrency budget

An account runs at most 20 jobs at once; a job over that queues, it does not fail.

| Held by                            | At most  | Set in                                                              |
| ---------------------------------- | -------- | ------------------------------------------------------------------- |
| A mutation sweep (each repository) | 6        | `max-parallel: 6` in `mutation-wave.yml`                            |
| The backend image scan             | 6        | two matrices of `max-parallel: 3` in `image-scan.yml`, side by side |
| The frontend live e2e              | 5        | `max-parallel: 5` in the frontend's `e2e-live`                      |
| Pushes, pull requests, Dependabot  | the rest | not schedulable                                                     |

Crons sit 10 to 30 minutes apart so the night blocks do not stack. A sweep that starts on a day with
a weekly block (the 1st, 4th or 9th falling on a Tuesday or Friday) is the only time two sweeps and a block meet.

## A new project

A project of its own takes a free day of the month for its sweep and a free pair of weekdays for the
rest. The owner decides when the first such project starts.
