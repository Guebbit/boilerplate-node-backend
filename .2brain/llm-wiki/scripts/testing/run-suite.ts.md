---
source: scripts/testing/run-suite.ts
source_sha256: 5aacccc561846fd207e32c565a34bd5f137dac69545b9ee1e868a227fa8e01c0
context_sha256: 347039d05e95102eb8f9596019a8c99d2e5ef6b8307bd7fe88fd3a40f164829c
generated_at: 2026-12-14T07:27:30.897777+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
A CLI wrapper (`#!/usr/bin/env tsx`) that runs one test layer (e.g. via `npm run test:integration`) as sequential jest processes. It exists to bound how much memory a layer holds at once on a low-memory machine, which no jest CLI flag does on its own. Jest keeps roughly 70 MB per test file in the process, so a large layer can hit Node's heap ceiling. Splitting the run into shards, where each process exits after N files, stops that climb.

## Key elements
- **Argument parsing**: `--unsharded` and `--keep-going` are stripped from `process.argv`. `splitSuiteNames` then takes the leading arguments that are keys of `SUITES` as suite names, and everything after them is passed through to jest.
- **Unknown suite**: exits 2 when the first argument is not a known suite.
- **`--unsharded` mode**:
  - Runs every named suite's patterns in one `spawnSync('npx', ['jest', ...])` process with inherited stdio, then exits with jest's status.
  - Used by coverage and the JSON report.
  - Still bounds workers unless the caller passed `--runInBand` or `--maxWorkers*`. The worker count comes from `workerCount` using the largest `workerPeakMb` among non-serialized suites. It uses 1 worker if every suite is serialized.
- **Sharded mode**: takes exactly one suite and exits 2 if given several. Several suites need `--unsharded`.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` for 1 worker. Otherwise it returns `--maxWorkers=N --workerIdleMemoryLimit=…MB`.
- **`recycleLimitFor(peakMb)`**: the recycle limit, floored at 1024 MB so workers are not recycled after nearly every file.
- **`countTestFiles()`**: runs `jest <patterns> --listTests` and counts the listed lines that end in a test-file suffix. It uses jest's own resolver, so `testPathIgnorePatterns` applies. It returns 0 if the spawn fails.
- **Budget and shard planning** (module-level values):
  - `budgetMb`, `targetMb` and `perShard` come from the memory budget.
  - `workers` is 1 for a serialized suite. Otherwise it comes from `workerCount`, with `JEST_WORKERS` as an override.
  - `inBand` is true when the suite is serialized or has a single worker.
  - `memoryShards` is the `JEST_SHARDS` override clamped to the file count, or `shardCount(fileCount, perShard)` for in-band suites, or 1 for parallel suites.
  - `selector` comes from `JEST_SHARD=<i>/<n>` for CI matrix jobs. `plan` holds the total shard count and the shard indices this process runs. When the selector is set, `sliceShards` picks the slice.
  - `recycleLimitMb` is the worker recycle limit.
- **Env knobs read**: `JEST_PROCESS_BUDGET_MB`, `JEST_WORKERS`, `JEST_SHARDS` (via `environmentKnob`) and `JEST_SHARD` (parsed directly from `process.env`).
- `--keep-going` is declared so that a red shard does not stop later shards, and the run exits with the first failing code. The shard loop that uses it is past the visible portion of the file.

## Relationships
- **`./machine-budget`**: supplies all the sizing math: `availableMemoryMb`, `clampShards`, `environmentKnob`, `filesPerShard`, `heapCapMb`, `parseShardSelector`, `processBudgetMb`, `shardCount`, `sliceShards`, `shardTargetMb` and `workerCount`.
- **`./suites`**: exports `SUITES`, keyed by suite name. Each entry provides `patterns`, `serialized` and `workerPeakMb`. This file is the single place that holds the test patterns.
- **`../modules-on-disk`**: provides `REPO_ROOT`, used as `cwd` for every spawned jest process.
- **`tests/unit/scripts/mutation/ci/merge.test.ts`**: a related graph neighbor. Nothing in the visible code shows a direct interaction.

## Notes
- Only in-band layers are sharded. Parallel layers rely on `--workerIdleMemoryLimit` recycling instead, so sharding them would only add a `mongod` boot per shard. `JEST_SHARDS` can still force sharding on a parallel layer.
- A layer narrowed to one worker (`JEST_WORKERS=1`) must get an explicit `--runInBand`. A CLI `--maxWorkers=1` cannot unset the config's idle-memory limit. Leaving one worker under that limit once left a 419-file unit run reporting nothing for 87 minutes.
- Top-level code runs on import, so the file is an entry-point script, not a library.
