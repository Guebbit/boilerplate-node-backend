---
source: scripts/testing/run-suite.ts
source_sha256: 9e0ddf95a037e0d6af6213f260a0ceba7336c8fd5f3d5b6778f6824e641d29e4
context_sha256: 30559829caeba0a85d9fbe6740f8dedcb7389d92969a7720b1bf85f25aa981b4
generated_at: 2026-12-24T23:23:20.668274+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
A CLI wrapper (`tsx`) behind `npm run test:<layer>` that runs one test layer as sequential jest processes. It exists to bound memory on small machines. Jest's process keeps what each test file allocates, so a large layer would hit Node's heap ceiling. The wrapper splits the layer into shards, so each process exits after N files, and it caps workers.

## Key elements
- **`--unsharded` flag**: runs the named suites' patterns in one jest process. Coverage and the JSON report use it because they need every pattern in one process. It still bounds workers unless the caller passed `--runInBand` or `--maxWorkers`. It then exits with jest's status.
- **`splitSuiteNames`**: takes the leading args that are keys of `SUITES` as suite names. The rest is passed through to jest untouched.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` for 1 worker. Otherwise it returns `--maxWorkers=N` and `--workerIdleMemoryLimit=…MB`.
- **Shuffle flags**: always passes `--randomize`. The seed comes from `commitSeed()` unless the caller passed `--seed=<n>`. The chosen order is logged as `[test] order …`.
- **Argument checks**: exit code 2 if no suite name is recognised. Sharded mode also exits 2 if more than one suite is named.
- **`countTestFiles`**: runs `npx jest <patterns> --listTests` and counts the listed test-file lines. This way jest's own resolver, including `testPathIgnorePatterns`, decides what counts. It returns 0 if the spawn fails.
- **Budget and shard planning** (module-level constants):
  - `budgetMb`, `targetMb` and `perShard` set the memory budget and how many files one shard may hold.
  - `workers` is 1 for a serialized suite. Otherwise it comes from `workerCount`.
  - `inBand` is true for a serialized suite or a single worker.
  - `memoryShards` comes from the `JEST_SHARDS` override (clamped to the file count). Otherwise only in-band layers are sharded, via `shardCount`. Parallel layers get 1.
  - `plan` holds the total shard count and the shards this process runs. If `JEST_SHARD=<i>/<n>` is set (a CI matrix job), `sliceShards` limits it to that slice. Otherwise it covers every shard in order.
  - `shards` is the total shard count. `--shard=k/shards` is passed when it is above 1.
- The file also begins computing a per-process `--max-old-space-size`. An in-band layer gets the whole shard target. A parallel layer gets only its share of the budget.

## Relationships
- `./machine-budget`: supplies the sizing helpers and constants used above (`processBudgetMb`, `shardTargetMb`, `filesPerShard`, `workerCount`, `shardCount`, `clampShards`, `sliceShards`, `parseShardSelector`, `environmentKnob`, `heapCapMb`, `availableMemoryMb`, `PER_FILE_RETENTION_MB`, `RECYCLE_LIMIT_MB`).
- `./suites`: `SUITES` is the single home for suite patterns. Each entry has `patterns`, `serialized`, `workerPeakMb` and `fileRetentionMb`.
- `./order-seed`: `commitSeed()` supplies the default shuffle seed.
- `../modules-on-disk`: `REPO_ROOT` is the `cwd` for every spawned `npx jest`.
- `tests/unit/scripts/mutation/ci/merge.test.ts`: listed as a graph neighbor. No direct interaction is visible in this file.

## Notes
- Environment knobs read through `environmentKnob`: `JEST_PROCESS_BUDGET_MB`, `JEST_WORKERS` and `JEST_SHARDS`. `JEST_SHARD` is read directly from `process.env`.
- Only in-band layers are sharded. Parallel layers rely on `--workerIdleMemoryLimit` recycling, because sharding them would add a `mongod` boot per shard.
- A layer narrowed to one worker gets `--runInBand` explicitly. A CLI `--maxWorkers=1` cannot unset the config's recycle limit, and the file says a 419-file unit run once reported nothing for 87 minutes.
- Module-level code runs top to bottom as a script, and the `--unsharded` branch calls `process.exit`. Importing the file therefore has side effects.
- Further reference in the file header: `docs/build/fork-tiers.md`.
