---
source: tests/unit/scripts/mutation/github-artifacts.test.ts
source_sha256: 616388d04aff0ea13de4986b2a97255b3eddc3388ae42eded114c7695d6554ea
context_sha256: a730a6e8d9a9a4038f628a008463f9c215c22833a072f96dad1d5c6737c3f3bb
generated_at: 2026-12-14T14:14:46.742946+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/github-artifacts.test.ts

## Purpose
Unit tests for `newestReport` in `scripts/mutation/github-artifacts.ts`, which decides which uploaded mutation report `npm run mutation:pull` downloads. The tests use synthetic artifact lists and never touch GitHub. The download step (`scripts/mutation/pull-report.ts`) is a thin GitHub CLI wrapper and is not covered here.

## Key elements
- `artifact(runId, createdAt, overrides)`: test helper that builds a `GitHubArtifact`. Defaults are name `REPORT_ARTIFACT`, `expired: false` and branch `main`. `overrides` can set `name`, `expired` and `branch`. `runId` goes into `workflow_run.id`, which is how the cases tell artifacts apart.
- `describe('newestReport')` cases:
  - Picks the newest `created_at`, whatever order the list is in.
  - Skips expired artifacts.
  - Skips runs whose `head_branch` is not `main`.
  - Skips artifacts with another name, such as `mutation-diff`.
  - For a result with a chosen report, asserts `artifact.workflow_run.id` on it.
  - For no usable report, asserts a `{ missing: reason }` result with these reasons:
    - `none-uploaded`: the list is empty, or holds only other-named artifacts.
    - `none-from-main`: every report is from another branch.
    - `all-expired`: every report from `main` is expired.
  - An expired `main` report next to a fresh `feature` one gives `all-expired`, not `none-from-main`.

## Relationships
- Imports `newestReport`, `REPORT_ARTIFACT` and the `GitHubArtifact` type from `scripts/mutation/github-artifacts.ts`. That module is the only code under test.

## Notes
- A successful `newestReport` result is an object with an `artifact` property. A failure is `{ missing: <reason> }`.
- The `missing` reasons are ordered by how far the filtering got. Name filtering comes first, then branch, then expiry, so a `main` report that is expired takes priority over an unrelated branch's report.
