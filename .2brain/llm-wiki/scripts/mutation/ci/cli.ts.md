---
source: scripts/mutation/ci/cli.ts
source_sha256: 947e7ffbae93d6f96ba82b2e9a0a6198bc32463a0420010422f1bd756fea1e8d
context_sha256: ccbe127676b09f65c34d9276bc6d4c9cc873977cd5c4bc49da534ae35c05a309
generated_at: 2026-12-29T05:08:11.275006+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/cli.ts

## Purpose
The command-line entry point for the GitHub mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The planning and merging logic lives in the pure modules beside it (`waves.ts`, `merge.ts`), and this file handles argument parsing, file I/O and `$GITHUB_OUTPUT` output. It is CI-only. `npm run mutation:full` uses its own `stryker.json` run.

## Key elements
- **Subcommands** are dispatched through the `commands` map: `config`, `wave`, `shard`, `outcome` and `merge`. An unknown or missing subcommand prints a usage line and exits with code 2.
- `writeConfig` reads `stryker.json` and writes `tmp/stryker.ci.json`. The output adds the `./scripts/mutation/ci/slice-ignorer.ts` plugin to `appendPlugins` and `ci-slice` to `ignorers`, and changes nothing else.
- `planWave` handles `wave`.
  - Wave 1 calls `firstWave(scope())`.
  - Later waves call `nextWave(previousPlan, readOutcomes(...))`.
  - It writes the plan JSON to `--out`, and prints `shards` (a JSON array of shard names) and `count`.
- `showShard` handles `shard`. It finds the named shard in a plan and prints the `mutate` and `slice` values from `strykerArguments`.
- `recordOutcome` handles `outcome`. It computes a status with `outcomeOf(exitCode, reportExists)` and writes `<name>.json` containing `{ name, status }`.
- `merge` reads all wave plans and the per-shard `mutation.json` files, then calls `mergeReports` against the last plan's `scope`. It writes `mutation.json`, `index.html` (via `renderHtml`, using the first shard's HTML as the template) and `summary.md` (via `formatSummary`). `summary.md` lists the 15 weakest files, and the command prints `incomplete`.
- `readFinished` pairs each `shard-<name>` report directory with its plan entry, in sorted order.
- `readOutcomes` loads the outcome JSON files in a directory into a `Map` keyed by shard name.
- `scope` maps `mutableFiles()` to `{ file, lines, physicalLines }`.
- Helpers:
  - `option` reads a required `--name=value` flag.
  - `readJson` parses a JSON file.
  - `writeOut` writes a file and creates its directory first.
  - `output` prints a `key=value` line.

## Relationships
- `scripts/cli.ts`: supplies `flagValue`, which `option` uses to read arguments.
- `scripts/mutation/ci/waves.ts`: supplies `firstWave`, `nextWave`, `outcomeOf`, `strykerArguments` and the `WavePlan` and `ShardOutcome` types.
- `scripts/mutation/ci/merge.ts`: supplies `mergeReports`, `renderHtml`, `formatSummary` and the `ShardReport` and `StrykerReport` types.
- `scripts/mutation/baseline.ts`: supplies `REPORT_PATH`, which `recordOutcome` checks to see whether a report exists. It also supplies `scoresFromReport`, which `merge` uses to rank the weakest files.
- `scripts/mutation/mutate-scope.ts`: supplies `mutableFiles` and `lineCount` for the planner's scope.
- The `merge.test.ts` and `waves.test.ts` unit tests cover the pure modules this file wraps, not this file itself.

## Notes
- Machine-readable `key=value` lines go to stdout, for `>> "$GITHUB_OUTPUT"`. All human-readable logging goes to stderr.
- JSON files are cast to their types without validation, because the pipeline or Stryker's reporter wrote them.
- `merge` throws if there are no wave plans. `showShard` throws if the shard is not in the plan.
- `merge` reads `index.html` from a finished shard's report directory only when at least one shard finished. Otherwise it writes no HTML.
- The script runs its subcommand at import time (top-level `command()`), so it is meant to be run directly with `tsx`, not imported.
