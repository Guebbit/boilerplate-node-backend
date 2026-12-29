---
source: scripts/ci/schedule-watchdog.ts
source_sha256: efc2135f56cca9c685f8b897ce92026a96968939ffe0081c9c8d88a3f38ef8ef
context_sha256: 26873deaa1686e5da22eb93f904fcb97aaa0e81916617e1661fdfbdc516f894f
generated_at: 2026-12-29T05:03:40.950749+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/schedule-watchdog.ts

## Purpose
A CI script (run with `npx tsx scripts/ci/schedule-watchdog.ts`) that detects scheduled GitHub Actions workflows that have silently stopped running. GitHub disables a schedule after 60 days without repository activity and gives no notice. This script exits non-zero so the workflow run goes red. It only reports. Re-enabling a workflow is left to the owner. It reads public data only, using a read-only token.

## Key elements
- `WatchedWorkflow` (interface): one workflow of one repo. Fields are `repo`, `path`, `state`, `createdAt`, `weekly` and `lastScheduledRun`.
- `hasWeeklyCron(text)`: parses workflow YAML with `yaml` and validates `on.schedule` with `zod`. It returns true if any cron has `*` in both the day-of-month and month fields, so it fires at least weekly. A monthly cron such as `7 0 1 * *` does not count.
- `scheduleProblems(workflows, now)`: pure verdict function that returns one message per problem, or an empty array if there are none. It flags two cases:
  - A workflow whose state is `disabled_inactivity`.
  - A workflow that is `active`, has a weekly cron, is older than 8 days, and has no scheduled run in the last 8 days (or never had one).
- `gh(...args)`: private wrapper around `gh api` using `execFile`, so no shell is involved. It returns non-empty stdout lines.
- `watchedIn(repo)`: private. Lists the repo's workflows whose path starts with `.github/workflows/`. For each one it fetches the raw file to compute `weekly`, and fetches the newest `event=schedule` run to get `lastScheduledRun`.
- Entry-point block: lists the owner's non-archived repos and gathers all workflows. It logs one status line per workflow, prints problems with `console.error`, and sets `process.exitCode` to 1 on any problem or any thrown error.

## Relationships
- `tests/unit/scripts/ci/schedule-watchdog.test.ts` is the unit test. It imports the exported `hasWeeklyCron` and `scheduleProblems` without calling GitHub, which the entry-point guard allows.
- `tests/unit/scripts/mutation/ci/waves.test.ts` and `src/infrastructure/config/store.ts` are graph neighbors. The file's content shows no direct import or call involving either.
- Its docs reference is `docs/reference/ops.md#the-red-run-alarm`.

## Notes
- The main block runs only when `process.argv[1]` has the basename `schedule-watchdog.ts`. Importing the module therefore causes no network calls.
- The owner comes from `GITHUB_REPOSITORY_OWNER` and defaults to `Guebbit`. Repos are listed through `users/<owner>/repos`.
- A workflow younger than 8 days is never flagged as stale. A state such as `disabled_manually` is not reported.
- Workflows without a file under `.github/workflows/` (GitHub's dynamic workflows, such as Copilot and Dependabot) are filtered out.
- It needs an authenticated `gh` CLI in the environment.
