---
source: scripts/testing/run-suite.ts
source_sha256: 807297cb0b810053f125d08660c5d49283be1387afbbbca074da339bceaa439b
context_sha256: 30559829caeba0a85d9fbe6740f8dedcb7389d92969a7720b1bf85f25aa981b4
generated_at: 2026-12-19T06:08:59.006241+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/run-suite.ts

## Purpose
CLI wrapper (`tsx`) that runs one test layer (e.g. `npm run test:integration`) as sequential jest processes. Its job is to bound memory on small machines. Jest's per-file retention (~70 MB per file) can exhaust Node's heap in a large layer, so the wrapper splits the layer into shards and caps workers and heap per process.

## Key elements
- **`unsharded` / `argumentsWithoutFlag`**: detect `--unsharded` and strip it from argv.
- **`splitSuiteNames`**: splits argv into leading suite names (keys of `SUITES`) and the jest passthrough arguments. The first argument that is not a suite key ends the suite names.
- **`workerFlags(workers, recycleLimitMb)`**: returns `--runInBand` when workers is 1. Otherwise it returns `--maxWorkers=N --workerIdleMemoryLimit=…MB`.
- **Shuffle flags**: every run passes `--randomize`. It adds `--seed=<commitSeed()>` unless the caller passed `--seed=`. The seed in use is logged as `[test] order …`.
- **Unsharded mode**: runs every named suite's patterns in one `spawnSync('npx', ['jest', …])` process with inherited stdio, then exits with jest's status. Workers are still bounded unless the caller passed `--runInBand` or `--maxWorkers`. This mode is meant for coverage and JSON-report runs.
- **Sharded mode** (exactly one suite):
  - `countTestFiles()` runs `jest --listTests` and counts the listed test files. It returns 0 if the spawn fails.
  - It computes `budgetMb`, `targetMb`, `perShard`, `workers`, `inBand`, `memoryShards`, `plan`, `shards` and `heapMb`.
  - `inBand` is true for a `serialized` suite or when workers is 1.
  - Only in-band layers are sharded by memory. Parallel layers get 1 shard, because worker recycling already handles their memory.
- **Exit codes**: exits 2 for an unknown suite name or for multiple suites without `--unsharded`.

## Relationships
- `./machine-budget`: supplies all budget math: `processBudgetMb`, `shardTargetMb`, `filesPerShard`, `workerCount`, `shardCount`, `clampShards`, `sliceShards`, `parseShardSelector`, `heapCapMb`, `availableMemoryMb`, `environmentKnob` and `RECYCLE_LIMIT_MB`.
- `./suites`: `SUITES` is the single home for each layer's `patterns`, `serialized` flag and `workerPeakMb`.
- `./order-seed`: `commitSeed()` provides the per-commit shuffle seed.
- `../modules-on-disk`: `REPO_ROOT` is used as the `cwd` for the spawned jest processes.
- `tests/unit/scripts/mutation/ci/merge.test.ts` is a graph neighbor, but no interaction is visible in the shown portion of this file.

## Notes
- Environment knobs: `JEST_PROCESS_BUDGET_MB`, `JEST_WORKERS`, `JEST_SHARDS` (clamped to the file count, since an empty shard makes jest exit non-zero), and `JEST_SHARD=<i>/<n>`. A CI matrix job sets `JEST_SHARD` to run only its slice, and it takes precedence over the memory-driven count.
- A layer narrowed to one worker must use `--runInBand`. A CLI `--maxWorkers=1` cannot override the config's recycle limit, and the header notes a 419-file unit run that reported nothing for 87 minutes.
- Heap cap: an in-band layer gets the whole shard target. Parallel workers each get a share of the full budget, so they don't jointly over-claim memory.
- Test counts come from jest's own `--listTests`, not a glob, so `testPathIgnorePatterns` (e.g. excluding `tests/replicas`) are respected.
- The module runs top-level on import; there is no exported API.
