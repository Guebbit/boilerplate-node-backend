---
source: scripts/mutation/github-artifacts.ts
source_sha256: 03c9a186e6b87b53e91b065291f4fc53e9c0d75e06b7f6260984864af848a51b
context_sha256: b53b7f70b725db43732cdc6da2cb2907ebce8f404ad03c9367c4aaaf7f51246e
generated_at: 2026-12-29T05:08:18.858421+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/github-artifacts.ts

## Purpose
Pure selection logic for `npm run mutation:pull`: it decides which `mutation-report` artifact to download from the list of GitHub Actions artifacts. It makes no network calls and writes no files. `pull-report.ts` does both.

## Key elements
- `REPORT_ARTIFACT` (`'mutation-report'`): the artifact the sweep's merge job uploads. It holds the merged `mutation.json` and `index.html`.
- `CORE_REPORT_ARTIFACT` (`'mutation-report-core'`): the name core's sweep uploads under.
- `reportArtifact(core)`: returns the artifact name for the default branch's report or for core's report.
- `GitHubArtifact`: the shape of one entry from GitHub's "list artifacts for a repository" endpoint, limited to the fields this file reads:
  - `name`, `expired` and `created_at`
  - `workflow_run.id`, `head_branch`, `repository_id` and `head_repository_id`
- `MissingReason`: `'none-uploaded' | 'none-from-main' | 'all-expired'`.
- `NewestReport`: either `{ artifact }` or `{ missing: MissingReason }`.
- `newestReport(artifacts, core = false)`: returns the newest downloadable report. It applies these steps in order:
  1. Keep artifacts whose name matches `reportArtifact(core)`. If none remain, return `none-uploaded`.
  2. Keep those from a run on `main` (the private `REPORT_BRANCH`) whose `head_repository_id` is a number equal to `repository_id`. If none remain, return `none-from-main`.
  3. Drop expired artifacts and pick the one with the latest `created_at`. If none remain, return `all-expired`.

## Relationships
- `pull-report.ts` is the consumer. It fetches the artifact list and downloads and writes the result. This module only picks the artifact. The docs say `workflow_run.id` is what `gh run download` takes.
- `tests/unit/scripts/mutation/github-artifacts.test.ts` is the unit test for these pure functions.

## Notes
- Core's cron also runs on the default branch, so the artifact name is the only way to tell core's report from the default branch's. The branch filter is `main` in both cases.
- The fork check refuses artifacts when `head_repository_id` is missing. GitHub's schema makes the id optional, and two missing ids would compare equal. A fork's `main` also shares the branch name, so the repository ids are compared as well.
- Expired artifacts still appear in listings but can't be downloaded. They are filtered out only after the branch and repository check, so `all-expired` means that a report existed on our `main` and every one of them had expired.
- `created_at` is sorted as an ISO-8601 string with `localeCompare`. The input list may be in any order and is not mutated, because the sort uses `toSorted`.
