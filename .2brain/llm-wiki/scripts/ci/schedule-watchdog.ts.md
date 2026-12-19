---
source: scripts/ci/schedule-watchdog.ts
source_sha256: efc2135f56cca9c685f8b897ce92026a96968939ffe0081c9c8d88a3f38ef8ef
context_sha256: dd75ee937f3151f8ae5ea0e5e7896e0bd4b3861379fa3e649959d6a12cc4d86b
generated_at: 2026-12-19T04:26:00.665486+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/schedule-watchdog.ts

## Purpose
A CI script that checks whether any scheduled GitHub Actions workflow across an account's repositories has silently stopped running. GitHub disables schedules after 60 days without repository activity and gives no notice, so a quiet weekly check looks the same as one that found nothing. The script exits non-zero (red) when it finds a sleeping schedule. It only reports. Re-enabling the workflow stays a manual step for the owner. It uses public data only, so a read-only token is enough.

## Key elements
- `WatchedWorkflow` (interface): one workflow of one repo, with `repo`, `path`, `state`, `createdAt`, `weekly` and `lastScheduledRun`.
- `hasWeeklyCron(text)`: parses a workflow file's YAML with `yaml` and validates `on.schedule` with `zod`. It returns true if any cron has `*` in both the day-of-month and month fields. A monthly cron such as `7 0 1 * *` does not count.
- `scheduleProblems(workflows, now)`: the pure verdict function. It returns one message per problem and an empty array when everything is awake. It flags two cases:
  - A workflow whose state is `disabled_inactivity`.
  - A workflow that is `active`, has a weekly cron, is at least 8 days old, and has either never run on a schedule or has not run in more than 8 days.
- `gh(...)` (internal): runs `gh api` through `execFile`, with arguments as a list and no shell. It returns the non-empty output lines.
- `watchedIn(repo)` (internal): lists the workflows whose path starts with `.github/workflows/`. For each one it fetches the raw file content, from which it derives `weekly`, and the newest `schedule`-event run. It returns `WatchedWorkflow[]`.
- Entry-point block: lists the owner's non-archived repos, gathers all workflows, logs one status line per workflow, prints the problems, and sets `process.exitCode` to 0 or 1.

## Relationships
- `tests/unit/scripts/ci/schedule-watchdog.test.ts` is the unit test for this file. It can import `hasWeeklyCron` and `scheduleProblems` without any GitHub call, because the CLI block only runs when the script is the entry point.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. The file content shows no direct interaction with it.
- It depends on the `gh` CLI at runtime, plus the `yaml` and `zod` packages.

## Notes
- The owner comes from `GITHUB_REPOSITORY_OWNER` and defaults to `Guebbit`. Repos are listed through `users/<owner>/repos`.
- The entry-point guard checks that `process.argv[1]` has the basename `schedule-watchdog.ts`.
- A workflow younger than 8 days is never flagged as stale.
- Workflows with no file under `.github/workflows/` (GitHub's dynamic ones, such as Copilot and Dependabot) are skipped.
- Workflows in other states, such as `disabled_manually`, are not reported.
- Any error in the run is logged and sets exit code 1.
