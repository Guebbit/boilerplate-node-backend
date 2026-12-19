---
source: scripts/ci/timeout-headroom.ts
source_sha256: 0be30a13274ea10324078ec1bf37601bec18b673bb59c4fef5b9e356e53ac887
context_sha256: abcc8072098cb5de8fc7a757c14f25fb75e893f5ea860f814d0c3cee1e631bc7
generated_at: 2026-12-19T04:26:17.076893+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/timeout-headroom.ts

## Purpose
A CLI script (run with `tsx`) that measures how close each CI job runs to its `timeout-minutes` cap. For each workflow file in this repository and its paired frontend repository, it compares the median duration of each job over the last 10 successful runs with the cap the file sets. It prints a markdown table of jobs at 50 % of the cap or more, and flags those at 75 % or more. The weekly `pending-updates` issue embeds this table. A cap sized on a small tier can fail on the largest one, and a job that passes at 90 % of its cap is a flake waiting for a slow runner.

## Key elements
- `RUNS_SAMPLED` (10), `SHOWN_FROM` (0.5) and `FLAGGED_FROM` (0.75): the sampling and threshold constants.
- `workflowJobs`: a zod schema that reads only each job's `timeout-minutes` (number or string).
- `JobRun`: a job's name (matrix cell included) and its minutes in one run.
- `HeadroomRow`: one table row with `workflow`, `job`, `medianMinutes`, `timeoutMinutes` and `share`.
- `median(values)`: the middle value of a list, or the mean of the two middle values when the length is even.
- `timeoutsIn(text)`: parses workflow YAML and returns a map of job id to numeric `timeout-minutes`. Expression (string) timeouts are skipped. It returns an empty map if the file doesn't match the workflow shape.
- `headroomRows(workflow, timeouts, runs)`: builds the rows for one workflow. Matrix cells named `id (cell)` count as the job `id`. Within one run, the longest cell counts. The row uses the median across runs, and jobs with no measured runs are omitted.
- `headroomTable(rows)`: filters rows at or above `SHOWN_FROM`, sorts them by share descending, and renders a markdown table with `⚠` on rows at or above `FLAGGED_FROM`. If no row qualifies, it returns a single "No job runs at 50 %…" sentence.
- `gh` (private): wraps `gh api` through `execFile`, with arguments passed as a list and never through a shell. An optional token overrides `GH_TOKEN`. It returns the non-empty stdout lines.
- `measure(repo, token)` (private): for each active workflow under `.github/workflows/`, it fetches the raw file and extracts the timeouts. It then fetches the ids of the latest successful runs and each run's successful jobs, with durations computed by `jq` from `started_at` and `completed_at`. It returns the rows from `headroomRows`.

## Relationships
- `tests/unit/scripts/ci/timeout-headroom.test.ts` tests this file. The entry-point guard lets the test import the exported pure functions (`median`, `timeoutsIn`, `headroomRows`, `headroomTable`) without calling GitHub.

## Notes
- The main block runs only when `process.argv[1]` has the basename `timeout-headroom.ts`.
- It reads `GH_TOKEN`, `GITHUB_REPOSITORY`, `FRONTEND_REPO` and `FRONTEND_TOKEN`. `GITHUB_REPOSITORY` is required, and the script throws without it. `FRONTEND_REPO` defaults to `Guebbit/boilerplate-vue-frontend`.
- The backend is measured with the ambient `GH_TOKEN`, and the frontend with `FRONTEND_TOKEN`.
- Repositories, workflows and runs are processed sequentially on purpose. A comment in the file says GitHub's secondary rate limit dislikes bursts of parallel calls.
- Only jobs with a `success` conclusion and a `completed_at` are measured. Only `success` workflow runs are sampled.
- Jobs are fetched with `per_page=100`, with no pagination.
- Output goes to stdout as two sections, `### <repo>`. Errors are logged as `[timeout-headroom] …` with exit code 1.
