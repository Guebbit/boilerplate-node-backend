---
source: scripts/mutation/github-artifacts.ts
source_sha256: 6aa6ae397f566aa0172a7684a88158f442e4cf3e2fbf6d1b4c5d7ed5bcd782ca
context_sha256: b53b7f70b725db43732cdc6da2cb2907ebce8f404ad03c9367c4aaaf7f51246e
generated_at: 2026-12-19T04:31:35.306405+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/github-artifacts.ts

## Purpose
Pure logic that decides which `mutation-report` artifact `npm run mutation:pull` should download from GitHub. It picks the newest non-expired report uploaded by a scheduled sweep on `main`, or says why none exists. It makes no GitHub calls and writes no files; `pull-report.ts` does both.

## Key elements
- `REPORT_ARTIFACT` (`'mutation-report'`): the artifact name the sweep's merge job uploads. It holds the merged mutation report JSON and its `index.html`.
- `CORE_REPORT_ARTIFACT` (`'mutation-report-core'`): the name core's sweep uploads under.
- `reportArtifact(core)`: returns the core name if `core` is true, otherwise the default name.
- `GitHubArtifact`: the subset of fields read from GitHub's "list artifacts for a repository" response. These are `name`, `expired`, `created_at` and `workflow_run.{id, head_branch}`.
- `MissingReason`: `'none-uploaded' | 'none-from-main' | 'all-expired'`.
- `NewestReport`: either `{ artifact }` or `{ missing: MissingReason }`.
- `newestReport(artifacts, core = false)`: filters the artifacts in this order:
  1. Keep those matching the wanted name. If none remain, return `none-uploaded`.
  2. Keep those whose `head_branch` is `main`. If none remain, return `none-from-main`.
  3. Drop expired ones and take the newest by `created_at`. If none remain, return `all-expired`.
- `REPORT_BRANCH` (`'main'`): not exported.

## Relationships
- `scripts/mutation/pull-report.ts` does the GitHub calls and file writes. It uses this module to choose the artifact name and the artifact to download. The header comment says so.
- `tests/unit/scripts/mutation/github-artifacts.test.ts` is the unit test for this module. The module is pure, so it can be tested without mocks.

## Notes
- Core's report is also uploaded from a cron on the default branch. Only the artifact name tells the two sweeps apart, which is why `core` changes the name and not the branch filter.
- Runs on other branches are skipped. Their reports measure that branch's code, not the sweep's.
- Expired artifacts still appear in GitHub's listing but can't be downloaded. They are filtered out last, so `all-expired` means `main` did upload a report.
- The input order doesn't matter. `newestReport` sorts by comparing `created_at` as strings, which works because the timestamps are ISO-8601.
