---
source: scripts/testing/run-suite.ts
source_sha256: bb696b23c4c831cb0caa2d6a6d8f47929fbfceda96fa8ce1c28b030965ead56f
context_sha256: d5d09a07b0be319006c1c37ce31af6ee25daff28f0523e85394a142dd1120e70
generated_at: 2026-12-29T05:09:52.064255+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
CLI wrapper behind `npm run test:<layer>` that runs one test layer as sequential jest processes. Its main job is bounding memory on a small machine: jest processes keep what they allocate across files, so a large layer is split into shards (a fresh process every N files) rather than relying on a bigger heap ceiling. It also supports an `--unsharded` mode that runs several suites in one process, for coverage and JSON reports.

## Key elements
- **`splitSuiteNames`**: takes the leading arguments that are keys of `SUITES` as suite names. Everything after the first non-suite argument is passed through to jest.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` when `workers` is 1. Otherwise it returns `--maxWorkers=N` and `--workerIdleMemoryLimit=…MB`.
- **Shuffle flags**: every run passes `--randomize`. The seed comes from `commitSeed()`, unless the caller passed `--seed=<n>` to replay one. The chosen order is logged as `[test] order …`.
- **Argument validation**: if no suite name is recognised, it exits with code 2. Sharded mode takes exactly one suite and exits with code 2 if given more.
- **`--unsharded` path**:
  - It joins the patterns of all named suites and runs one `npx jest` via `spawnSync` with inherited stdio.
  - Unless the caller passed `--runInBand` or `--maxWorkers`, it bounds workers with `workerCount`. It sizes them from the largest `workerPeakMb` among non-serialized suites, or runs in band if every suite is serialized.
  - It exits with jest's status, or 1 if there is none.
- **`countTestFiles`**: runs `jest <patterns> --listTests` and counts lines ending in `.test.ts`. It exits 1 if jest can't list the files, so an unanswerable count never becomes 0.
- **Sharded planning** (computed in order):
  - `budgetMb` comes from `processBudgetMb(JEST_PROCESS_BUDGET_MB)`.
  - `targetMb` is `shardTargetMb(budgetMb)`.
  - `perShard` is `filesPerShard(targetMb, retention)`. Retention is `suite.fileRetentionMb` for serialized suites and `PER_FILE_RETENTION_MB` otherwise.
  - `workers` is 1 for serialized suites, otherwise `workerCount(...)` with `JEST_WORKERS` as an override.
  - `inBand` is `suite.serialized || workers === 1`.
  - `memoryShards` is `clampShards(JEST_SHARDS, fileCount)` if that override is set. Otherwise it is `shardCount(fileCount, perShard)` for in-band layers and 1 for parallel ones.
  - `plan` comes from `JEST_SHARD=<i>/<n>` (a CI matrix slice) via `sliceShards`, or covers every shard in order.
  - `shards = plan.total`.

## Relationships
- `./machine-budget`: supplies the memory and worker math (budgets, shard counts and slicing, worker count, `JEST_*` env knobs, `RECYCLE_LIMIT_MB`, `PER_FILE_RETENTION_MB`).
- `./suites`: `SUITES` maps each layer name to its jest `patterns`, `serialized` flag, `workerPeakMb` and `fileRetentionMb`.
- `./order-seed`: `commitSeed()` provides the default shuffle seed.
- `./shard-report`: `runReport`, `shardOutcome` and `ShardResult` are imported to record and summarize per-shard results. The visible part of the file doesn't show how they are used.
- `../modules-on-disk`: `REPO_ROOT` is the `cwd` for every spawned jest.

## Notes
- Only in-band layers are sharded by default. Parallel layers rely on `--workerIdleMemoryLimit` recycling, so sharding them too would only add repeated `mongod` boots. `JEST_SHARDS` can still force it.
- A layer narrowed to one worker (`JEST_WORKERS=1`) must get an explicit `--runInBand`. A CLI `--maxWorkers=1` can't undo the config's recycle limit, and a 419-file unit run once reported nothing for 87 minutes.
- Per the header, a failed shard doesn't stop the run, and the last line names each failed shard. Ctrl-C does stop the run.
- `JEST_SHARD` wins over `JEST_SHARDS` and the memory-driven count.
- The file runs its logic at module top level, with no exported API. The `logger.ts` and `merge.test.ts` neighbors aren't used in the visible portion.
