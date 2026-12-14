---
source: stryker.json
source_sha256: 9c753469be1f55f114b0086b1f7f0a368d1fb2020016c909f66b1e13027d53b6
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:22:21.469782+00:00
model: claude-code:claude-sonnet-5-5
---

# stryker.json

## Purpose
Configuration for the Stryker mutation-testing tool. It runs Jest as the test runner against the project's source code and writes mutation reports under `tmp/`. It validates against the schema shipped in `@stryker-mutator/core`.

## Key elements
- **`testRunner` / `jest`**: Uses Jest with `projectType: "custom"` and `configFile: "jest.config.mutation.js"`. `enableFindRelatedTests` is on. An inline `config.testPathIgnorePatterns` excludes these test areas:
  - contract tests (global and per-module)
  - fuzz tests
  - integration journeys
  - `tests/cross-cutting/contract-bundles.test.ts`
  - replicas, broker and storage tests
  - `tmp/` and `.claude/worktrees/`
- **`mutate`**: Mutates `src/infrastructure`, `src/kernel`, `src/domain-primitives` and `src/modules/*/**`. It excludes `*.generated.ts`, each module's `index.ts` and each module's `tests/`.
- **`ignorePatterns`**: `tmp/**`, `dist/**`, `docs/**` and `.claude/**`.
- **`coverageAnalysis: "perTest"`**: Runs only the tests that cover each mutant.
- **`incremental` / `incrementalFile`**: Incremental runs are enabled, with the state file configured under `tmp/reports/`.
- **`reporters`**: `html`, `clear-text`, `progress` and `json`.
  - The HTML report is configured to write under `tmp/reports/mutation/`.
  - The JSON report is configured to write under `tmp/reports/mutation/`.
- **`tempDirName`**: `tmp/stryker`.
- **`thresholds`**: `high` is 80, `low` is 60 and `break` is `null`, so a low score never fails the run.
- **Runtime limits**: `timeoutMS` is 30000, `dryRunTimeoutMinutes` is 20, `concurrency` is 4 and `maxTestRunnerReuse` is 1. With a reuse limit of 1, the test runner process is restarted after every test run.
- **`packageManager`**: `npm`.

## Relationships
No graph neighbors. Its glob patterns refer to the `src/` and `tests/` directory layouts.

## Notes
- `break: null` means mutation score is informational only and does not gate CI.
- All output goes to `tmp/`, which is also excluded from mutation and from test discovery.
