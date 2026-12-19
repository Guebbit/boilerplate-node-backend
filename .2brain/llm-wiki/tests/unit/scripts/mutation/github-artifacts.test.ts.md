---
source: tests/unit/scripts/mutation/github-artifacts.test.ts
source_sha256: 7217ba436f29668b984e16a94aea48adf53d3f4dafb07bc897fd9bf44e470872
context_sha256: a730a6e8d9a9a4038f628a008463f9c215c22833a072f96dad1d5c6737c3f3bb
generated_at: 2026-12-19T06:39:05.582086+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/github-artifacts.test.ts

## Purpose
Unit tests for `newestReport` in `scripts/mutation/github-artifacts.ts`, which decides which uploaded mutation report `npm run mutation:pull` downloads. The tests use synthetic artifact lists and never contact GitHub. The download step (`pull-report.ts`) is only a thin wrapper over the GitHub CLI.

## Key elements
- `artifact(runId, createdAt, overrides)` is a local factory that builds a `GitHubArtifact`. It defaults to the `REPORT_ARTIFACT` name, `expired: false`, and `head_branch: 'main'`. Overrides can set `name`, `expired`, and `branch`.
- `describe('newestReport')` covers the default selection:
  - It picks the newest `created_at`, whatever order the list is in.
  - It skips expired artifacts, artifacts from non-`main` branches, and artifacts with other names such as `mutation-diff`.
  - For an empty list or a list with no matching artifacts, it returns `{ missing: 'none-uploaded' }`.
  - When every report is from another branch, it returns `{ missing: 'none-from-main' }`.
  - When every `main` report is expired, it returns `{ missing: 'all-expired' }`. `all-expired` wins over `none-from-main` when an expired `main` report sits beside a fresh feature-branch one.
- `describe('newestReport for core')` covers the second argument `true`:
  - With `true`, it selects the `CORE_REPORT_ARTIFACT` sweep even when the default-name artifact is newer.
  - Without the flag, the core artifact is ignored.
  - With `true` and only a default-name artifact present, it returns `none-uploaded`.

## Relationships
- It imports `newestReport`, `REPORT_ARTIFACT`, `CORE_REPORT_ARTIFACT`, and the `GitHubArtifact` type from `scripts/mutation/github-artifacts.ts`. That module is the only code under test.

## Notes
- Results are asserted with `toHaveProperty('artifact.workflow_run.id', n)`. This implies a found result has an `artifact` property. The tests check only the run id of that property.
- A run id doubles as the case label, so each test names the artifact it expects by its `runId`.
