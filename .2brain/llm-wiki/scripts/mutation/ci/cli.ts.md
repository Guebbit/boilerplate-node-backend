---
source: scripts/mutation/ci/cli.ts
generated_at: 2026-12-19T06:05:40.606697+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/cli.ts

## Purpose
The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. This file only handles argument parsing, file I/O and wiring. The planning and merging logic lives in `waves.ts` and `merge.ts`. `key=value` lines go to stdout for `>> "$GITHUB_OUTPUT"`, and human-readable logs go to stderr. It is CI-only and is not used by `npm run mutation:full`, which keeps its own `stryker.json` run.

## Key elements
Subcommands, dispatched through the `commands` map from `process.argv[2]`:
- `config` (`writeConfig`): reads `stryker.json` and writes a derived config to `tmp/stryker.ci.json`, a path built at runtime. It appends the `./scripts/mutation/ci/slice-ignorer.ts` plugin and the `ci-slice` ignorer, and changes nothing else.
- `wave` (`planWave`): with `--wave=1` it calls `firstWave(scope())`. Otherwise it calls `nextWave` with the `--previous` plan and the outcomes read from `--outcomes`. It writes the plan to `--out` and emits `shards` (a JSON array of names) and `count`.
- `shard` (`showShard`): finds the named shard in a plan, calls `strykerArguments`, and emits `mutate` and `slice`. It throws if the shard isn't in the plan.
- `outcome` (`recordOutcome`): computes `outcomeOf(exit code, whether REPORT_PATH exists)`. It writes `<out>/<name>.json` and emits `status`.
- `merge`: reads all wave plans (sorted by wave) and the per-shard Stryker reports. It calls `mergeReports(finished, lastPlan.scope)` and writes a merged JSON report, an HTML page and a markdown summary under `--out`. It emits `incomplete`. The summary lists the 15 lowest-scoring files (`WEAKEST_SHOWN`).

Helpers:
- `option(name)`: reads a required `--name=value` flag via `flagValue` and throws if it is missing.
- `readJson` and `writeOut`: JSON reading, and file writing that creates the parent directory first.
- `output`: prints a `key=value` line.
- `scope()`: maps `mutableFiles()` to `{file, lines, physicalLines}`.
- `readOutcomes`: loads outcome files into a `Map<name, ShardOutcome>`.
- `readFinished`: pairs each shard's report with its plan entry, in name order.

## Relationships
- `scripts/cli.ts`: supplies `flagValue` for flag parsing.
- `scripts/mutation/baseline.ts`: supplies `REPORT_PATH` (used to decide whether a shard produced a report) and `scoresFromReport` (used for the weakest-files list).
- `scripts/mutation/mutate-scope.ts`: supplies `mutableFiles` and `lineCount`, which feed the first-wave planner.
- `scripts/mutation/ci/waves.ts`: supplies `firstWave`, `nextWave`, `outcomeOf`, `strykerArguments` and the `WavePlan` and `ShardOutcome` types.
- `scripts/mutation/ci/merge.ts`: supplies `mergeReports`, `renderHtml`, `formatSummary` and the `ShardReport` and `StrykerReport` types.

## Notes
- Exit code 2 and a usage message on stderr for an unknown or missing subcommand. The subcommand runs at module load, with no exported API.
- JSON files are cast rather than validated. They are written by this pipeline or by Stryker's JSON reporter.
- `merge` takes its HTML template from the first finished shard's `shard-<name>/index.html`. Report directories are expected to be named `shard-<name>`. It throws if no wave plans exist, and it skips the HTML if no shards finished.
- Missing report or outcome directories are treated as empty.
- The generated config goes under `tmp/` so it is gitignored and outside Stryker's sandbox copy.
