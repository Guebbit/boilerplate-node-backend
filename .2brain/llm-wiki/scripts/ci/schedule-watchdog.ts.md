---
source: scripts/ci/schedule-watchdog.ts
source_sha256: efc2135f56cca9c685f8b897ce92026a96968939ffe0081c9c8d88a3f38ef8ef
context_sha256: 26873deaa1686e5da22eb93f904fcb97aaa0e81916617e1661fdfbdc516f894f
generated_at: 2026-12-29T05:50:26.959587+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/schedule-watchdog.ts

## Purpose
A CI script (run with `npx tsx scripts/ci/schedule-watchdog.ts`) that detects scheduled GitHub Actions workflows that have silently stopped running. GitHub disables a schedule after 60 days without repository activity and gives no notice, so a silent weekly check looks the same as one that found nothing. The script exits non-zero (a red run) when it finds a sleeping schedule. Re-enabling stays a manual action by the owner. It reads public data only, using a read-only token.

## Key elements
- `WatchedWorkflow` (interface): one workflow in one repo. Fields are `repo`, `path`, `state`, `createdAt`, `weekly` and `lastScheduledRun`.
- `hasWeeklyCron(text)`: parses a workflow file's YAML with `yaml` and validates `on.schedule` with `zod`. It returns true if any cron has `*` in both the day-of-month and month fields, so it fires at least weekly. A monthly cron such as `7 0 1 * *` doesn't count.
- `scheduleProblems(workflows, now)`: the pure verdict function. It returns one message per problem, or an empty array when nothing is wrong. It reports two cases:
  - The state is `disabled_inactivity`.
  - The workflow is `active`, has a weekly cron, is not "young", and has no scheduled run in the last 8 days (`STALE_AFTER_DAYS`) or has never had one.
- `gh(...args)` (internal): runs `gh api ...` through `execFile` with an argument list and no shell. It returns the non-empty stdout lines.
- `watchedIn(repo)` (internal): lists the repo's workflows whose path starts with `.github/workflows/`, which excludes GitHub's dynamic workflows. For each one it fetches the raw file to compute `weekly` and fetches the newest `event=schedule` run.
- Entry-point block: lists the owner's non-archived repos, with the owner taken from `GITHUB_REPOSITORY_OWNER` and defaulting to `Guebbit`. It logs one status line per workflow, prints each problem to stderr, and sets `process.exitCode` to 1 on problems or errors and 0 otherwise.

## Relationships
- `tests/unit/scripts/ci/schedule-watchdog.test.ts` is the unit test. It imports `hasWeeklyCron` and `scheduleProblems` without calling GitHub, because the entry-point block runs only when the script is the main file.
- `tests/unit/scripts/mutation/ci/waves.test.ts` and `src/infrastructure/config/store.ts` are graph neighbors. This file does not import either of them, and no direct interaction is visible in its code.
- It depends on the external `gh` CLI, `yaml` and `zod`. Its docs reference is `docs/reference/ops.md#the-red-run-alarm`.

## Notes
- A workflow file created less than 8 days ago ("young") is never flagged as stale, so a new schedule gets time for its first run.
- Only `active` workflows are checked for staleness. Other states, such as `disabled_manually`, are logged but not flagged, and only `disabled_inactivity` is a problem.
- The entry-point guard compares `path.basename(process.argv[1])` to `schedule-watchdog.ts`. Running the script under a different file name would skip the main block.
- Any `gh` or parsing failure is printed as `[schedule-watchdog] <message>` and exits 1.
