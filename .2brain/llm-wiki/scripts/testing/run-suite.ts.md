---
source: scripts/testing/run-suite.ts
source_sha256: bb696b23c4c831cb0caa2d6a6d8f47929fbfceda96fa8ce1c28b030965ead56f
context_sha256: d5d09a07b0be319006c1c37ce31af6ee25daff28f0523e85394a142dd1120e70
generated_at: 2026-12-29T05:56:54.442972+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
CLI wrapper behind `npm run test:<layer>` (integration and friends) that runs one test layer as sequential jest processes. Its main job is bounding memory on small machines: jest processes keep what they allocate across files, so large in-band layers are split into shards that each exit after N files. It also supports an `--unsharded` mode that runs several suites in one process.

## Key elements
- **Argument parsing**: `--unsharded` is stripped from argv. `splitSuiteNames` takes the leading arguments that are keys of `SUITES` as suite names, and everything after the first non-key is passed through to jest.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` when `workers` is 1. Otherwise it returns `--maxWorkers=N` and `--workerIdleMemoryLimit=<n>MB`.
- **Shuffle flags**: every run passes `--randomize`. It adds `--seed=<commitSeed()>` unless the caller passed `--seed=`. The script logs `[test] order <seed>`.
- **Unsharded branch**: concatenates the patterns of all named suites and runs one `npx jest` via `spawnSync` with inherited stdio. It exits with jest's status, or 1 if there is none. Worker flags are added only if the caller gave neither `--runInBand` nor `--maxWorkers`. The worker count comes from `workerCount` using the largest `workerPeakMb` among non-serialized suites, or 1 if all are serialized.
- **Sharded branch** (exactly one suite):
  - `countTestFiles()` runs `jest --listTests` with the suite's patterns and counts the `.test.ts` lines. It exits 1 if jest can't list the files.
  - `budgetMb` and `targetMb` come from `processBudgetMb` and `shardTargetMb`. `perShard` comes from `filesPerShard`.
  - `workers` is 1 for a serialized suite. Otherwise it comes from `workerCount`.
  - `inBand` is true when the suite is serialized or `workers === 1`.
  - `memoryShards` is the `JEST_SHARDS` override clamped to the file count, or `shardCount(fileCount, perShard)` if in band, or 1 for a parallel layer.
  - `JEST_SHARD=<i>/<n>` is parsed by `parseShardSelector`. `sliceShards` then picks which shards this matrix job runs. Without it, all shards run in order.
  - `plan` holds the total shard count and the shards this process runs. `shards` is the total.

## Relationships
- `./suites`: provides `SUITES`, the single registry of test patterns. Each suite has `patterns`, `serialized`, `workerPeakMb` and `fileRetentionMb`.
- `./machine-budget`: all memory and shard arithmetic (`processBudgetMb`, `shardTargetMb`, `filesPerShard`, `shardCount`, `clampShards`, `sliceShards`, `parseShardSelector`, `workerCount`, `environmentKnob`, `PER_FILE_RETENTION_MB`, `RECYCLE_LIMIT_MB`). It also exports `availableMemoryMb` and `heapCapMb`, which are imported here.
- `./order-seed`: `commitSeed()` supplies the deterministic shuffle seed.
- `./shard-report`: `runReport`, `shardOutcome` and the `ShardResult` type are imported for per-shard outcomes and the final report. The visible part of the file doesn't show how they are used.
- `../modules-on-disk`: `REPO_ROOT` is the `cwd` for every spawned jest.
- `spawn` and `spawnSync` come from `node:child_process`.

## Notes
- Exit codes: 2 for an unknown suite or for several suites without `--unsharded`. 1 when jest can't list files.
- Only in-band layers are sharded. Parallel layers rely on `--workerIdleMemoryLimit` recycling, because sharding them would cost a `mongod` boot per shard.
- A layer narrowed to one worker (`JEST_WORKERS=1`) must get an explicit `--runInBand`. A CLI `--maxWorkers=1` can't unset the config's worker recycle limit, and a 419-file unit run once reported nothing for 87 minutes.
- File counting uses jest's own `--listTests` rather than a glob, so `testPathIgnorePatterns` (for example `tests/replicas`) is respected. A failed listing is a hard error. Counting 0 would let a `JEST_SHARD` slice pass with nothing run.
- Environment knobs: `JEST_PROCESS_BUDGET_MB`, `JEST_WORKERS`, `JEST_SHARDS`, `JEST_SHARD`.
- The header says a failing shard doesn't stop the run, and the last line names each one. Ctrl-C does stop it.
