---
source: tests/unit/scripts/mutation/github-artifacts.test.ts
source_sha256: 7217ba436f29668b984e16a94aea48adf53d3f4dafb07bc897fd9bf44e470872
context_sha256: a730a6e8d9a9a4038f628a008463f9c215c22833a072f96dad1d5c6737c3f3bb
generated_at: 2026-12-19T04:49:38.789585+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/github-artifacts.test.ts

## Purpose
Unit tests for `newestReport` from `scripts/mutation/github-artifacts.ts`, which decides which uploaded mutation report `npm run mutation:pull` downloads. The tests run against synthetic artifact lists and never contact GitHub. The download half (`scripts/mutation/pull-report.ts`) is a thin wrapper over the GitHub CLI.

## Key elements
- `artifact(runId, createdAt, overrides)` is a local factory that builds a `GitHubArtifact`. It defaults to the `REPORT_ARTIFACT` name, `expired: false` and branch `main`. `overrides` can set `name`, `expired` and `branch`. `branch` is mapped to `workflow_run.head_branch`.
- `describe('newestReport')` covers the default behavior:
  - It picks the newest `created_at` regardless of list order.
  - It skips expired artifacts, runs from other branches, and artifacts with other names (for example `mutation-diff`).
  - With no usable artifact it returns `{ missing: reason }`:
    - `none-uploaded` for an empty list, or when only other artifacts exist.
    - `none-from-main` when every report is from another branch.
    - `all-expired` when every report from `main` is expired.
  - An expired `main` report beside a fresh feature-branch report gives `all-expired`, not `none-from-main`.
- `describe('newestReport for core')` covers the second argument, `true`:
  - It selects the `CORE_REPORT_ARTIFACT` sweep even when the default-branch report is newer.
  - Without the flag, the core artifact is ignored.
  - With the flag and only default-branch artifacts, it returns `none-uploaded`.

## Relationships
- It imports `newestReport`, `REPORT_ARTIFACT`, `CORE_REPORT_ARTIFACT` and the `GitHubArtifact` type from `scripts/mutation/github-artifacts.ts`, the only module under test.

## Notes
- A successful result is checked with `toHaveProperty('artifact.workflow_run.id', …)`. The run id is how the cases tell artifacts apart.
- The success shape is `{ artifact, ... }` and the failure shape is `{ missing: <reason> }`.
