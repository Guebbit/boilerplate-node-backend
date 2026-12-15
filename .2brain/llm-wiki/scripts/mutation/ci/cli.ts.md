---
source: scripts/mutation/ci/cli.ts
generated_at: 2026-12-14T10:10:01.946209+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/cli.ts

## Purpose
The command-line entry point for the GitHub Actions mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The planning, merging and wave logic lives in the pure modules beside it (`waves.ts`, `merge.ts`). This file only does the file I/O and argument parsing around them. It is CI only: `npm run mutation:full` does not use it and keeps its own `stryker.json` run.

## Key elements
- **Subcommand dispatch** (`commands`): maps `config`, `wave`, `shard`, `outcome` and `merge` to handlers. An unknown or missing subcommand prints usage to stderr and exits with code 2.
- **`writeConfig`** (`config`): reads `stryker.json` and writes a derived Stryker config to `tmp/stryker.ci.json` (the `CI_CONFIG_PATH` constant). The only additions are the `./scripts/mutation/ci/slice-ignorer.ts` plugin in `appendPlugins` and `ci-slice` in `ignorers`.
- **`planWave`** (`wave`): for `--wave=1` it calls `firstWave(scope())`. For later waves it calls `nextWave` with the `--previous` plan and the outcomes read from `--outcomes`. It writes the plan to `--out` and prints `shards` (a JSON array of names) and `count`.
- **`showShard`** (`shard`): finds the named shard in a plan and prints `mutate` and `slice` from `strykerArguments`. It throws if the shard is not in the plan.
- **`recordOutcome`** (`outcome`): derives a status with `outcomeOf(exitCode, existsSync(REPORT_PATH))`. It writes `<out>/<name>.json` and prints `status`.
- **`merge`**: reads all wave plans (sorted by wave) and the finished shard reports. It runs `mergeReports` against the last plan's `scope`. Under `--out` it writes the merged JSON report, an HTML page (when at least one shard finished) and a Markdown summary, and prints `incomplete`.
- **Helpers**:
  - `option` returns a required `--name=value` argument and throws if it is missing.
  - `readJson` parses JSON and returns `unknown`. Callers cast the result without validating it.
  - `writeOut` creates the parent directory before writing.
  - `output` prints a `key=value` line.
  - `scope` builds the mutate scope with `lines` and `physicalLines` for each file.
  - `readOutcomes` and `readFinished` load outcome files and shard reports.

## Relationships
- `../../cli` (`scripts/cli.ts`): supplies `flagValue`, which `option` wraps.
- `../baseline` (`scripts/mutation/baseline.ts`): supplies `REPORT_PATH`, used to tell whether a shard produced a report, and `scoresFromReport`, used to rank the weakest files.
- `../mutate-scope` (`scripts/mutation/mutate-scope.ts`): `mutableFiles` and `lineCount` provide the scope that goes into planning.
- `./waves` (`scripts/mutation/ci/waves.ts`): provides `firstWave`, `nextWave`, `outcomeOf` and `strykerArguments`, plus the `WavePlan` and `ShardOutcome` types.
- `./merge` (`scripts/mutation/ci/merge.ts`): provides `mergeReports`, `renderHtml` and `formatSummary`, plus the `ShardReport` and `StrykerReport` types.

## Notes
- **stdout and stderr**: stdout carries only `key=value` lines meant for `>> "$GITHUB_OUTPUT"`. Human-readable logs go to stderr with a `[mutation-ci]` prefix.
- **Generated config**: the file written by `config` is regenerated on every job. It is gitignored, derived from `stryker.json` and never committed.
- **Shard report layout**: `readFinished` expects each report in a `<reports>/shard-<name>/` directory, in a file named `mutation.json`. `merge` takes the HTML template from the first finished shard's `index.html`.
- **Unvalidated reads**: every JSON read is cast to its expected type without validation, because the files come from this pipeline or from Stryker's reporter.
- **Lines reported**: the summary lists the `WEAKEST_SHOWN` (15) lowest-scoring files.
- **Slicing plugin**: `slice-ignorer.ts` is referenced by path only. It is not imported here, and it is not among the graph neighbors.
