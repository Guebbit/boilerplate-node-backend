---
source: scripts/mutation/github-artifacts.ts
source_sha256: 03c9a186e6b87b53e91b065291f4fc53e9c0d75e06b7f6260984864af848a51b
context_sha256: b53b7f70b725db43732cdc6da2cb2907ebce8f404ad03c9367c4aaaf7f51246e
generated_at: 2026-12-29T05:54:43.338411+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/github-artifacts.ts

## Purpose
Pure selection logic for `npm run mutation:pull`: it decides which `mutation-report` artifact to download from the list GitHub returns. It does no network calls or file writes. Those happen in `pull-report.ts`.

## Key elements
- `REPORT_ARTIFACT` (`'mutation-report'`): the artifact the sweep's merge job uploads. It holds the merged `mutation.json` and its `index.html`.
- `CORE_REPORT_ARTIFACT` (`'mutation-report-core'`): the name core's sweep uploads under. Core's cron also runs on the default branch, so only the name tells the two apart.
- `reportArtifact(core)`: returns the artifact name for the default branch's report or for core's report.
- `GitHubArtifact`: the subset of fields read from GitHub's "list artifacts for a repository" response. These are `name`, `expired`, `created_at`, and `workflow_run` (`id`, `head_branch`, and the optional `repository_id` and `head_repository_id`).
- `MissingReason`: `'none-uploaded' | 'none-from-main' | 'all-expired'`.
- `NewestReport`: either `{ artifact }` or `{ missing: MissingReason }`.
- `newestReport(artifacts, core = false)`: returns the newest downloadable report from a scheduled sweep, or the reason none exists.

## Relationships
- `pull-report.ts` does the GitHub calls and file writes. This module supplies the artifact name and the choice of artifact. The `workflow_run.id` field is the id that `gh run download` takes.
- `tests/unit/scripts/mutation/github-artifacts.test.ts` is the unit test for these pure functions.

## Notes
- `newestReport` filters in this order, and `missing` reports the first step that left nothing:
  1. Keep artifacts with the wanted name, else `none-uploaded`.
  2. Keep artifacts whose run is on branch `main` and from this repository, else `none-from-main`.
  3. Drop expired artifacts, else `all-expired`.
  4. Take the one with the latest `created_at`.
- A fork can use the same branch name, so the branch name alone is not trusted. A run counts only if `head_repository_id` is a number equal to `repository_id`.
- Both ids are optional in GitHub's schema, and two missing ids would compare equal. The `typeof ... === 'number'` check therefore refuses artifacts with no repository id.
- The input order doesn't matter. The function sorts a copy with `toSorted`, comparing the ISO-8601 `created_at` strings with `localeCompare`.
- `REPORT_BRANCH` is the hard-coded, unexported `'main'`. It applies to core's report too, because core's cron also runs on the default branch.
