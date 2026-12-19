---
source: scripts/testing/run-suite.ts
source_sha256: 807297cb0b810053f125d08660c5d49283be1387afbbbca074da339bceaa439b
context_sha256: 30559829caeba0a85d9fbe6740f8dedcb7389d92969a7720b1bf85f25aa981b4
generated_at: 2026-12-19T04:34:14.583390+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
CLI wrapper that runs one test layer (`npm run test:integration` and similar) as sequential jest processes, so a large layer doesn't exhaust memory on a weak machine. Jest keeps roughly 70 MB per test file in the process, so the wrapper bounds that retention by sharding and capping workers and heap. It is the home for memory-aware jest invocation, in place of a bare `jest` call.

## Key elements
- **`unsharded` / `argumentsWithoutFlag`**: detect and strip the `--unsharded` flag from `process.argv`.
- **`splitSuiteNames`**: splits argv into leading suite names (keys of `SUITES`) and the jest passthrough arguments that follow.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` when workers is 1. Otherwise it returns `--maxWorkers=N` and `--workerIdleMemoryLimit=…MB`.
- **Shuffle flags**: every run passes `--randomize`. It adds `--seed=<commitSeed()>` unless the caller supplied `--seed=`. The chosen order is logged as `[test] order …`.
- **Usage errors**: exits 2 when no suite name is recognised. It also exits 2 when sharded mode is given more than one suite.
- **`--unsharded` branch**: runs one `spawnSync('npx', ['jest', ...])` over the combined patterns of all named suites, then exits with jest's status.
  - Intended for coverage and JSON-report runs, which set their own jest flags.
  - It still bounds workers, unless the caller passed `--runInBand` or `--maxWorkers`.
  - Worker count is computed from the non-serialized suites' `workerPeakMb`. It is 1 if every suite is serialized.
- **Sharded mode** (exactly one suite):
  - `countTestFiles()` runs `jest --listTests` over the suite's patterns and counts the listed lines that end in a test-file suffix. It returns 0 if the spawn fails.
  - `budgetMb`, `targetMb`, `perShard` and `fileCount` come from the machine-budget helpers.
  - `workers` is 1 for a serialized suite. Otherwise it comes from `workerCount` (`cpuReserve: 2`, `JEST_WORKERS` override).
  - `inBand` is true for a serialized suite or when `workers === 1`.
  - `memoryShards` is `clampShards(JEST_SHARDS, fileCount)` if that override is set. Otherwise it is `shardCount(fileCount, perShard)` for an in-band layer, or 1 for a parallel layer.
  - `plan` honours a `JEST_SHARD=<i>/<n>` selector (a CI matrix slice) via `parseShardSelector` and `sliceShards`. Without a selector it runs every shard in order.
  - `heapMb` is the `--max-old-space-size` for each spawned process. An in-band process gets the whole shard target. A parallel layer gets each worker's share of the budget.

## Relationships
- `./machine-budget`: supplies the memory and worker arithmetic: `processBudgetMb`, `shardTargetMb`, `filesPerShard`, `workerCount`, `shardCount`, `clampShards`, `parseShardSelector`, `sliceShards`, `heapCapMb`, `availableMemoryMb`, `environmentKnob` and `RECYCLE_LIMIT_MB`.
- `./suites`: `SUITES` maps layer names to jest `patterns`, `serialized` and `workerPeakMb`. It is the single source of patterns.
- `./order-seed`: `commitSeed()` provides the deterministic per-commit shuffle seed.
- `../modules-on-disk`: `REPO_ROOT` is the `cwd` for every spawned jest.
- `tests/unit/scripts/mutation/ci/merge.test.ts` is listed as a graph neighbor. Nothing in the visible content shows a direct interaction.

## Notes
- Only in-band layers are sharded. Parallel layers rely on `--workerIdleMemoryLimit` recycling, since sharding them too would add `mongod` boots for no gain.
- A layer narrowed to one worker (`JEST_WORKERS=1`) must use `--runInBand`. Jest's `--maxWorkers=1` cannot override the recycle limit set in config, and a 419-file unit run once reported nothing for 87 minutes in that state.
- Environment knobs: `JEST_PROCESS_BUDGET_MB`, `JEST_WORKERS`, `JEST_SHARDS`, `JEST_SHARD`.
- `JEST_SHARD` fixes the slice count, so it overrides both `JEST_SHARDS` and the memory-driven count.
- The module header says `--unsharded` skips the budget math. The code does still compute a worker count from the budget unless the caller bounded workers.
