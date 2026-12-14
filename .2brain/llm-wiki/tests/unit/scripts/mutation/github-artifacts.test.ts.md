---
source: tests/unit/scripts/mutation/github-artifacts.test.ts
source_sha256: 616388d04aff0ea13de4986b2a97255b3eddc3388ae42eded114c7695d6554ea
context_sha256: a730a6e8d9a9a4038f628a008463f9c215c22833a072f96dad1d5c6737c3f3bb
generated_at: 2026-12-14T09:29:24.776459+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/github-artifacts.test.ts

## Purpose
Unit tests for `newestReport` in `scripts/mutation/github-artifacts.ts`, which decides which uploaded mutation report `npm run mutation:pull` downloads. The tests use synthetic artifact lists and never contact GitHub. The download step (`scripts/mutation/pull-report.ts`) is a thin GitHub CLI wrapper and is not covered here.

## Key elements
- `artifact(runId, createdAt, overrides)`: test helper that builds a `GitHubArtifact`.
  - Defaults: `name` is `REPORT_ARTIFACT`, `expired` is `false`, and the run's `head_branch` is `main`.
  - `overrides` can set `name`, `expired` and `branch`.
  - `runId` is what identifies each case in the assertions.
- `describe('newestReport')` cases:
  - Picks the newest upload regardless of list order.
  - Skips expired artifacts.
  - Skips runs from other branches.
  - Skips artifacts with a different name, such as `mutation-diff`.
  - Returns `{ missing: 'none-uploaded' }` for an empty list, or when only other artifacts exist.
  - Returns `{ missing: 'none-from-main' }` when every report is from another branch.
  - Returns `{ missing: 'all-expired' }` when every report from `main` is expired.
  - Returns `all-expired`, not `none-from-main`, when an expired `main` report sits beside a fresh `feature` report.

## Relationships
- Imports `newestReport`, `REPORT_ARTIFACT` and the `GitHubArtifact` type from `scripts/mutation/github-artifacts.ts`, and tests only that module.
- Successful results are checked by the chosen artifact's run id; failures are checked as `{ missing: <reason> }`.

## Notes
- Missing-reason precedence: an expired report from `main` counts toward `all-expired` even when a newer non-`main` report exists.
- The expected branch is `main`, and the helper sets it by default.
