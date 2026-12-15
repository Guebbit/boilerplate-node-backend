---
source: scripts/testing/run-suite.ts
source_sha256: 5aacccc561846fd207e32c565a34bd5f137dac69545b9ee1e868a227fa8e01c0
context_sha256: 347039d05e95102eb8f9596019a8c99d2e5ef6b8307bd7fe88fd3a40f164829c
generated_at: 2026-12-14T10:17:07.483564+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose

CLI wrapper (`npm run test:integration` and friends) that runs one test layer as sequential jest processes. It exists to bound memory on small machines: jest keeps roughly 70 MB per test file in the process, so large layers hit Node's heap ceiling. Splitting a layer into shards, where each shard is a separate process, stops that growth.

## Key elements

- **Flags and argv parsing**
  - `--unsharded` runs every named suite's patterns in a single jest process.
  - `--keep-going` lets later shards run after a red one. The run still exits with the first failing code.
  - `splitSuiteNames` takes the leading arguments that are `SUITES` keys as suite names. Everything after the first non-key is passed through to jest.
- **Usage errors**
  - Exit code 2 is used when no known suite is named.
  - Exit code 2 is also used when several suites are given without `--unsharded`.
- **`workerFlags(workers, recycleLimitMb)`** returns `--runInBand` when `workers === 1`. Otherwise it returns `--maxWorkers=N --workerIdleMemoryLimit=…MB`.
- **`recycleLimitFor(peakMb)`** returns `max(1024, peak)`. The floor stops jest from recycling a worker after nearly every file.
- **Unsharded path**
  - It concatenates the patterns of all named suites.
  - It bounds workers using the largest `workerPeakMb` among the non-serialized suites. If every suite is serialized, it runs in band.
  - It skips the worker bounds if the caller passed `--runInBand` or `--maxWorkers*`.
  - It runs `npx jest` via `spawnSync` with inherited stdio and exits with jest's status, or 1 if there is none.
- **Sharded path (one suite)**
  - `countTestFiles()` runs `jest --listTests` and counts the listed test files. It returns 0 if the spawn failed.
  - Memory math: `budgetMb` (from `JEST_PROCESS_BUDGET_MB` or free memory), then `targetMb`, then `perShard`.
  - `workers` is 1 for a serialized suite. Otherwise it comes from `workerCount` with a CPU reserve of 2 and the `JEST_WORKERS` override.
  - `inBand` is true when the suite is serialized or `workers === 1`.
  - `memoryShards` is the clamped `JEST_SHARDS` override if set. Otherwise it is `shardCount(fileCount, perShard)` for an in-band layer and 1 for a parallel layer.
  - `selector` and `plan` handle `JEST_SHARD=<i>/<n>` for CI matrix jobs. The selector fixes the slice count, and `plan.mine` lists the shards this process runs.
  - `recycleLimitMb` and the `--max-old-space-size` value for each spawned process are also computed here. The visible part of the file stops partway through the heap computation.

## Relationships

- `./machine-budget` supplies all the sizing and parsing helpers: `availableMemoryMb`, `clampShards`, `environmentKnob`, `filesPerShard`, `heapCapMb`, `parseShardSelector`, `processBudgetMb`, `shardCount`, `sliceShards`, `shardTargetMb` and `workerCount`.
- `./suites` supplies `SUITES`, the single home for test patterns. Each entry has `patterns`, `serialized` and `workerPeakMb`.
- `../modules-on-disk` supplies `REPO_ROOT`, used as the `cwd` for every jest spawn.
- `tests/unit/scripts/mutation/ci/merge.test.ts` is a graph neighbor. The visible part of this file has no direct interaction with it.

## Notes

- Only in-band layers are sharded. A parallel layer relies on `--workerIdleMemoryLimit` recycling, because sharding it as well would cost an extra `mongod` boot per shard.
- `JEST_WORKERS=1` forces `--runInBand`. A CLI `--maxWorkers=1` cannot unset the config's `workerIdleMemoryLimit`. The source cites a 419-file unit run that reported nothing for 87 minutes when left as one worker under a recycle ceiling.
- `JEST_SHARDS` is clamped to the file count, because an empty shard makes jest exit non-zero.
- File counts come from `jest --listTests` rather than a glob, so `testPathIgnorePatterns` (for example, keeping `tests/replicas` out) is honored.
