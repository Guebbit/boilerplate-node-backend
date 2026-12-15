---
source: stryker.json
source_sha256: 79a2af9ec6f95382bde8449e9d38c0388b4e92f613d469ff2c58179dcf9d6159
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T12:47:46.077176+00:00
model: claude-code:claude-sonnet-5-5
---

# stryker.json

## Purpose
Configuration for Stryker mutation testing. It runs Jest as the test runner against selected source directories and writes HTML and JSON reports under `tmp/`. Incremental mode is on to speed up repeat runs.

## Key elements
- **`testRunner` / `jest`**: Uses Jest with `projectType: "custom"` and the config file `jest.config.mutation.js`. `enableFindRelatedTests` is on. An inline `testPathIgnorePatterns` excludes these test suites from mutation runs:
  - contract, fuzz, journeys, replicas, broker and storage tests
  - the `contract-bundles` test
  - `tmp/` and `.claude/worktrees/`
- **`mutate`**: Mutates `src/infrastructure`, `src/kernel`, `src/domain-primitives`, and `src/modules/*/**`. It excludes:
  - `*.generated.ts` files
  - each module's `index.ts` and `tests/`
  - `src/modules/access/scripts/bootstrap-access.ts`
  - `src/modules/account/scripts/refresh-breached-passwords.ts`
- **`ignorePatterns`**: `tmp/**`, `dist/**`, `docs/**`, `.claude/**`.
- **Reporters**: `html`, `clear-text`, `progress` and `json`. The HTML and JSON reports are written under `tmp/reports/mutation/`.
- **`coverageAnalysis: "perTest"`**: Runs only the tests that cover each mutant.
- **Incremental**: `incremental: true`, with the incremental state file kept under `tmp/reports/`.
- **`thresholds`**: `high: 80`, `low: 60`, `break: null`, so a low score never fails the run.
- **Runtime settings**: `tempDirName` is `tmp/stryker`, `dryRunTimeoutMinutes` is 20, `timeoutMS` is 30000, `concurrency` is 4, and `maxTestRunnerReuse` is 1.
- **`$schema` / `packageManager`**: The schema comes from `node_modules/@stryker-mutator/core`, and the package manager is `npm`.

## Relationships
The dependency graph shows no neighbors, so this file has no tracked interactions with other files. It only refers by path to the `src/` and `tests/` directory layout.

## Notes
- `break: null` means the mutation score is reported but not enforced.
- `maxTestRunnerReuse: 1` restarts the test runner after each mutant, which is slower but isolates runs.
- Everything Stryker generates lives under `tmp/`, which is also excluded from `ignorePatterns` and from Jest's test paths.
