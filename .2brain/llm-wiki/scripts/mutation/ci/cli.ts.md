---
source: scripts/mutation/ci/cli.ts
source_sha256: 947e7ffbae93d6f96ba82b2e9a0a6198bc32463a0420010422f1bd756fea1e8d
context_sha256: ccbe127676b09f65c34d9276bc6d4c9cc873977cd5c4bc49da534ae35c05a309
generated_at: 2026-12-29T05:54:35.987686+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/cli.ts

## Purpose
This is the command-line entry point for the GitHub Actions mutation-testing sweep. Each step in `mutation.yml` and `mutation-wave.yml` calls one subcommand. The file only does argument parsing, file I/O and wiring. The planning and merging logic lives in the pure modules `waves.ts` and `merge.ts`. It is CI-only: `npm run mutation:full` doesn't use it and keeps its own `stryker.json` run.

## Key elements
- **Subcommand dispatch**: `commands` maps `config`, `wave`, `shard`, `outcome` and `merge` to handlers. An unknown or missing subcommand prints usage to stderr and exits with code 2. Otherwise the file runs the chosen handler at import time.
- **`writeConfig`** (`config`): reads `stryker.json` and writes `tmp/stryker.ci.json`. The written file appends the `./scripts/mutation/ci/slice-ignorer.ts` plugin to `appendPlugins` and `ci-slice` to `ignorers`. It changes nothing else.
- **`planWave`** (`wave`): with `--wave=1` it calls `firstWave(scope())`. Otherwise it calls `nextWave(previousPlan, readOutcomes(dir))`. It writes the plan JSON to `--out`. It prints `shards` (a JSON array of shard names) and `count` as outputs.
- **`showShard`** (`shard`): finds the named shard in a plan, calls `strykerArguments`, and prints `mutate` and `slice` as outputs. It throws if the shard isn't in the plan.
- **`recordOutcome`** (`outcome`): turns `--exit` and whether `REPORT_PATH` exists into a status via `outcomeOf`. It writes `<out>/<name>.json` and prints `status`.
- **`merge`** (`merge`): loads all wave plans, sorted by wave, and the finished shard reports. It calls `mergeReports` against the last plan's scope. It writes `mutation.json`, `index.html` (rendered from the first finished shard's HTML template) and `summary.md` to `--out`. The summary lists the 15 weakest-scoring files. It prints `incomplete`, the count of files not measured.
- **Helpers**:
  - `option(name)` reads a required `--name=value` flag and throws if it's missing.
  - `readJson` is an untyped JSON read. Callers cast the result.
  - `writeOut` creates the parent directory before writing.
  - `output` prints a `key=value` line.
  - `scope()` maps `mutableFiles()` to `{file, lines, physicalLines}`.
  - `readOutcomes` and `readFinished` load outcome files and shard reports from directories.

## Relationships
- `scripts/cli.ts`: supplies `flagValue`, which `option` wraps.
- `scripts/mutation/ci/waves.ts`: supplies `firstWave`, `nextWave`, `outcomeOf`, `strykerArguments` and the `WavePlan` and `ShardOutcome` types. It holds the planning logic.
- `scripts/mutation/ci/merge.ts`: supplies `mergeReports`, `renderHtml`, `formatSummary` and the `ShardReport` and `StrykerReport` types.
- `scripts/mutation/baseline.ts`: supplies `REPORT_PATH` and `scoresFromReport`.
- `scripts/mutation/mutate-scope.ts`: supplies `mutableFiles` and `lineCount`, which define the sweep's scope.
- The file also references `./scripts/mutation/ci/slice-ignorer.ts` by path only. It does not import it.

## Notes
- **Stdout contract**: stdout carries only `key=value` lines meant for `>> "$GITHUB_OUTPUT"`. All human-readable logging goes to stderr with a `[mutation-ci]` prefix.
- **Unvalidated JSON**: plan, outcome and report files are cast, not validated. The code assumes this pipeline or Stryker wrote them.
- **Shard directory naming**: `readFinished` expects report directories named `shard-<name>`, each containing `mutation.json`. `merge` also reads `index.html` from the first finished shard's directory. Directories with no matching shard or no `mutation.json` are skipped.
- **Missing outcome directory**: a missing outcomes or reports directory is treated as empty. A missing plans directory is not handled, so `readdirSync` would throw there.
- **Generated config**: `tmp/stryker.ci.json` is generated fresh each job and is not committed. It lives under `tmp/`, so it is gitignored and sits outside Stryker's sandbox copy.
