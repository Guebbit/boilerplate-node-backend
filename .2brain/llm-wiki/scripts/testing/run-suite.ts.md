---
source: scripts/testing/run-suite.ts
source_sha256: 9e0ddf95a037e0d6af6213f260a0ceba7336c8fd5f3d5b6778f6824e641d29e4
context_sha256: 30559829caeba0a85d9fbe6740f8dedcb7389d92969a7720b1bf85f25aa981b4
generated_at: 2026-12-24T23:35:20.727211+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
A CLI wrapper (`tsx`) behind `npm run test:<layer>` that runs one test layer as sequential jest processes. Its job is to bound memory on small machines. Jest keeps about 70 MB per integration file (120 MB assumed for contract) in the process after each file, so large layers hit Node's heap ceiling. The wrapper shards the layer so each process exits before that happens. It also has an `--unsharded` mode for coverage and JSON-report runs.

## Key elements
- **`unsharded` / `argumentsWithoutFlag`**: detect `--unsharded` and strip it from argv.
- **`splitSuiteNames`**: takes the leading arguments that are keys of `SUITES` as suite names. The first non-key argument starts the jest passthrough arguments.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` when `workers === 1`. Otherwise it returns `--maxWorkers=N` plus `--workerIdleMemoryLimit=<n>MB`.
- **`callerSeed` / `shuffleFlags`**: every run passes `--randomize`. It uses `--seed=<commitSeed()>` unless the caller supplied `--seed=`. The chosen order is logged as `[test] order ...`.
- **Unsharded branch**: runs all named suites' patterns in one `spawnSync('npx', ['jest', ...])` with inherited stdio, then exits with jest's status.
  - It applies worker bounds unless the caller passed `--runInBand` or `--maxWorkers`.
  - The worker count is based on the largest `workerPeakMb` among non-serialized suites. If every suite is serialized, it runs in band.
- **`countTestFiles()`**: runs `jest <patterns> --listTests` and counts lines ending in `.test.ts`. It asks jest so that `testPathIgnorePatterns` is respected. It returns 0 if the spawn fails.
- **Sharded budget math**:
  - `budgetMb` comes from `JEST_PROCESS_BUDGET_MB` or free memory.
  - `targetMb` is the budget after `shardTargetMb`'s cap.
  - `perShard` is the number of files a shard may hold, from `filesPerShard`. It uses `suite.fileRetentionMb` for serialized suites and `PER_FILE_RETENTION_MB` otherwise.
  - `workers` is 1 for serialized suites. Otherwise it comes from `workerCount`, which honors the `JEST_WORKERS` override.
  - `inBand = suite.serialized || workers === 1`.
- **`memoryShards`**: the shard count.
  - `JEST_SHARDS` is clamped to the file count.
  - Otherwise in-band layers use `shardCount(fileCount, perShard)`.
  - Parallel layers use 1.
- **`selector` / `plan` / `shards`**: `JEST_SHARD=<i>/<n>` (set by a CI matrix job) takes precedence and makes this process run only its slice, via `sliceShards`. Without it, all shards run in order.
- The visible part of the file ends while it is defining the per-process `--max-old-space-size`. That value is an in-band layer's whole shard target. For a parallel layer it is a per-worker share of the budget.

## Relationships
- **`./machine-budget`**: supplies all the memory and worker math used here. This covers budgets, shard targets, shard counts and slicing, worker counts, heap caps, `RECYCLE_LIMIT_MB`, `PER_FILE_RETENTION_MB`, and the env knobs and shard selector parsing.
- **`./suites`**: `SUITES` is the single source of suite names and jest `patterns`. Each suite also provides `serialized`, `workerPeakMb`, and `fileRetentionMb`.
- **`./order-seed`**: `commitSeed()` gives the deterministic per-commit shuffle seed.
- **`../modules-on-disk`**: `REPO_ROOT` is the `cwd` for every spawned jest.

## Notes
- Exit code 2 means a usage error: no known suite was named, or more than one suite was given in sharded mode. Combining suites requires `--unsharded`.
- Only in-band layers are sharded by default. Parallel layers rely on `--workerIdleMemoryLimit` recycling, and sharding them as well would repeat `mongod` boots. `JEST_SHARDS` can still force it.
- A layer narrowed to one worker must pass `--runInBand`. A CLI `--maxWorkers=1` cannot override the recycle limit set in the config. The source notes that a 419-file unit run once reported nothing for 87 minutes without it.
