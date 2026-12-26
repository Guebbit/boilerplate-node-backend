---
source: scripts/mutation/ci/cli.ts
source_sha256: 947e7ffbae93d6f96ba82b2e9a0a6198bc32463a0420010422f1bd756fea1e8d
context_sha256: d3d6e7da227bb4077b39715da5777c488f41ef9be4a4cecfb67316020f2c3011
generated_at: 2026-12-24T23:33:31.031142+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/cli.ts

## Purpose
The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The file only does argument parsing, file I/O and wiring. The planning and merging logic lives in the pure modules `waves.ts` and `merge.ts`. It is CI only, and `npm run mutation:full` does not use it.

## Key elements
- **Subcommand dispatch**: the `commands` map and `process.argv[2]` select a handler. An unknown or missing subcommand prints usage and exits with code 2.
- **`config` (`writeConfig`)**: reads `stryker.json` and appends the slicing plugin (`./scripts/mutation/ci/slice-ignorer.ts`) and the `ci-slice` ignorer. It writes the result to a generated config file under `tmp/` (`CI_CONFIG_PATH`).
- **`wave` (`planWave`)**: with `--wave=1` it calls `firstWave(scope())`. For later waves it calls `nextWave` with the previous plan and the outcomes directory. It writes the plan JSON and emits `shards` (a JSON array of names) and `count` as outputs.
- **`shard` (`showShard`)**: finds the named shard in a plan, calls `strykerArguments`, and emits `mutate` and `slice`. It throws if the shard is not in the plan.
- **`outcome` (`recordOutcome`)**: uses `outcomeOf(exit code, whether REPORT_PATH exists)` to compute a status. It writes a per-shard `<name>.json` containing `{name, status}` and emits `status`.
- **`merge`**:
  - It reads all wave plans and the per-shard Stryker JSON reports (via `readFinished`).
  - It calls `mergeReports` against the last plan's `scope`.
  - Under `--out` it writes the merged JSON report, an HTML page (rendered from the first finished shard's HTML template) and a Markdown summary. The summary lists the 15 lowest-scoring files (`WEAKEST_SHOWN`).
  - It emits `incomplete` as an output.
  - It throws if there are no plans.
- **Helpers**:
  - `option(name)` reads a required `--name=value` flag and throws if it is missing.
  - `readJson` and `writeOut` do JSON file I/O; `writeOut` creates the parent directory first.
  - `output` prints a `key=value` line.
  - `scope()` builds the mutate scope with both `lines` and `physicalLines`.
  - `readOutcomes` reads outcome files into a `Map` keyed by shard name.

## Relationships
- `scripts/cli.ts`: supplies `flagValue`, which `option` wraps.
- `scripts/mutation/baseline.ts`: supplies `REPORT_PATH` and `scoresFromReport`.
- `scripts/mutation/mutate-scope.ts`: supplies `mutableFiles` and `lineCount`, which feed the planner's scope.
- `scripts/mutation/ci/waves.ts`: supplies the planning functions `firstWave`, `nextWave`, `outcomeOf` and `strykerArguments`, and the `WavePlan` and `ShardOutcome` types.
- `scripts/mutation/ci/merge.ts`: supplies `mergeReports`, `renderHtml` and `formatSummary`, and the `ShardReport` and `StrykerReport` types.
- `tests/unit/scripts/mutation/ci/merge.test.ts` and `waves.test.ts` test the pure modules this CLI calls, not the CLI itself.
- The other listed neighbors (`build-bundles.ts`, `run-live.test.ts`, `contract-data.ts`) are not referenced by this file.

## Notes
- Machine-readable `key=value` output goes to stdout, for `>> "$GITHUB_OUTPUT"`. Human-readable logs go to stderr with a `[mutation-ci]` prefix.
- JSON files are cast to the expected types without validation. The code assumes this pipeline or Stryker wrote them.
- Shard report directories are expected to be named `shard-<name>`. `readFinished` strips the `shard-` prefix to match plan entries, and it skips shards that have no Stryker report file in their directory.
- The script runs its chosen subcommand at import time, so it is a script and not a library.
