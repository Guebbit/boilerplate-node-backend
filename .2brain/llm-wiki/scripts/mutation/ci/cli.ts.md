---
source: scripts/mutation/ci/cli.ts
source_sha256: 947e7ffbae93d6f96ba82b2e9a0a6198bc32463a0420010422f1bd756fea1e8d
context_sha256: d3d6e7da227bb4077b39715da5777c488f41ef9be4a4cecfb67316020f2c3011
generated_at: 2026-12-14T07:20:44.195585+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/cli.ts

## Purpose
The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The planning and merging logic lives in the pure modules beside this file (`waves.ts`, `merge.ts`). This file only does argument parsing, file I/O and printing. It is CI-only: `npm run mutation:full` does not use it and keeps its own `stryker.json` run.

## Key elements
- **Subcommand table (`commands`)**: maps `config`, `wave`, `shard`, `outcome` and `merge` to handlers. An unknown or missing subcommand prints usage to stderr and exits with code 2.
- **`writeConfig`** (`config`): reads `stryker.json` and appends the slicing plugin (`./scripts/mutation/ci/slice-ignorer.ts`) and the `ci-slice` ignorer. It writes the result to a generated Stryker config under `tmp/` (the `CI_CONFIG_PATH` constant).
- **`planWave`** (`wave`): with `--wave=1` it calls `firstWave` on the real mutate scope. For later waves it calls `nextWave` with the previous plan (`--previous`) and the shard outcomes (`--outcomes`). It writes the plan JSON to `--out` and emits `shards` (a JSON array of shard names) and `count`.
- **`showShard`** (`shard`): finds the named shard in a plan, calls `strykerArguments`, and emits `mutate` and `slice`. It throws if the shard is not in the plan.
- **`recordOutcome`** (`outcome`): derives a status with `outcomeOf(exitCode, reportExists)` and writes `<name>.json` to `--out`. It emits `status`.
- **`merge`** (`merge`): reads all wave plans and each finished shard's Stryker JSON report, then calls `mergeReports` against the last plan's scope. Under `--out` it writes the merged JSON report, an HTML page (via `renderHtml`, using the first shard's HTML as the template) and a Markdown summary (via `formatSummary`, including the 15 lowest-scoring files). It emits `incomplete`.
- **Helpers**:
  - `option` reads a required `--name=value` flag and throws if it is missing.
  - `readJson` parses a file without validating it.
  - `writeOut` creates the parent directory before writing.
  - `output` prints a `key=value` line.
  - `scope` builds the planner's input of file, `lines` and `physicalLines`.
  - `readOutcomes` and `readFinished` load outcome files and shard reports from a directory.

## Relationships
- `scripts/cli.ts`: supplies `flagValue`, which `option` uses to read arguments.
- `scripts/mutation/baseline.ts`: supplies `REPORT_PATH` (checked to see whether a shard produced a report) and `scoresFromReport` (used for the weakest-files list).
- `scripts/mutation/mutate-scope.ts`: supplies `mutableFiles` and `lineCount`, which define the scope that gets planned.
- `scripts/mutation/ci/waves.ts`: supplies `firstWave`, `nextWave`, `outcomeOf`, `strykerArguments` and the `WavePlan` and `ShardOutcome` types.
- `scripts/mutation/ci/merge.ts`: supplies `mergeReports`, `renderHtml`, `formatSummary` and the `ShardReport` and `StrykerReport` types.
- `tests/unit/scripts/mutation/ci/waves.test.ts` and `tests/unit/scripts/mutation/ci/merge.test.ts` test the pure modules this file wraps, not the CLI itself.

## Notes
- **Stdout and stderr**: stdout carries only `key=value` lines meant for `>> "$GITHUB_OUTPUT"`. Human-readable logs go to stderr with a `[mutation-ci]` prefix.
- **No validation**: JSON files are cast to their types without checking. This is deliberate, because they are written by this same pipeline or by Stryker's JSON reporter.
- **Missing inputs**: `readOutcomes` and `readFinished` tolerate a missing directory and treat it as empty. `merge` throws if the plans directory has no plan files. `readdirSync(plansDirectory)` itself throws if that directory does not exist.
- **Shard directory naming**: each shard's report directory is expected to be named `shard-<name>`. The `shard-` prefix is stripped to match plan entries.
- **HTML template**: the merged HTML page is only written if at least one shard report was found. It borrows the first finished shard's HTML page.
- **Generated config**: the CI config lives under `tmp/`, so it is gitignored and outside Stryker's sandbox copy. It is written fresh on each job and is never committed.
