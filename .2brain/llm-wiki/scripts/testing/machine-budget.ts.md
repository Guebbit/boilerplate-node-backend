---
source: scripts/testing/machine-budget.ts
source_sha256: 06c39a8b897fa23dd75109f9e5eee987b0d01f4c435cae2a01d6ef3f6e7b011f
context_sha256: a3c24d3cd23292e2a1835c9f99954129d1e814954b2424085332ef644870f75d
generated_at: 2026-12-29T05:56:24.317718+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
This file is the single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable`, not `os.totalmem()`) and the caller's declared per-unit cost. From those it derives worker counts, per-process heap caps and shard counts. An explicit environment variable always beats the heuristics. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed. Background is in `docs/build/weak-machines.md`.

## Key elements
- `availableMemoryMb()`: returns `process.availableMemory()` in MB, capped at total RAM and floored at 1. Libuv's figure counts reclaimable page cache and respects cgroup limits.
- `environmentKnob(name)`: reads a positive-integer sizing knob from `process.env` first, then from `.env`. It returns `undefined` if the value is unset, empty or invalid.
- `positiveInteger(value)`: parses a positive integer, or returns `undefined`.
- `readEnvironmentFile()` / `environmentFileValues`: parse the repo-root `.env` with `parseEnv`, once at module load. They return `{}` when the file is missing.
- Constants:
  - `OS_RESERVE_MB` (2048, not exported): headroom left for the OS, containers and an editor.
  - `PROCESS_BASELINE_MB` (1100): cost of a jest process plus the in-process `mongod`.
  - `PER_FILE_RETENTION_MB` (70): memory each integration test file leaves behind.
  - `MIN_PROCESS_BUDGET_MB`: baseline plus one file's retention.
  - `MAX_SHARD_PEAK_MB` (8192): a guard rail on shard size, not a target.
  - `RECYCLE_LIMIT_MB` (1024): used for `--workerIdleMemoryLimit`.
- `processBudgetMb(override?)`: returns the override if given. Otherwise it returns available memory minus the OS reserve, floored at `MIN_PROCESS_BUDGET_MB`.
- `shardTargetMb(budgetMb)`: clamps the budget between `MIN_PROCESS_BUDGET_MB` and `MAX_SHARD_PEAK_MB`.
- `filesPerShard(targetMb, retentionMb)`: returns `floor((target - baseline) / retention)`, at least 1.
- `shardCount(fileCount, perShard)`: returns the number of sequential jest processes, between 1 and `fileCount`.
- `clampShards(override, fileCount)`: clamps an explicit `JEST_SHARDS` to `fileCount` so no shard is empty.
- `parseShardSelector(value)`: parses `JEST_SHARD=i/n` (1-based, `1 <= i <= n`) into `{ index, count }`, or `undefined`.
- `sliceShards(selector, memoryShards, fileCount)`: splits a layer's memory-driven shards across CI matrix jobs. It returns the total shard count and the 1-based shards this job runs.
- `workerFootprintMb(peakMb)`: returns `RECYCLE_LIMIT_MB + peakMb`, the budget for one parallel worker.
- `workerCount(...)`: takes `peakMb`, `cpuReserve`, `budgetMb` and `override`. It sizes the worker pool by both cores and memory, and clamps an override that would starve workers. Its body is not shown here.

## Relationships
- `scripts/testing/run-suite.ts` and `scripts/testing/suites.ts` are neighbors in the dependency graph. The file's docs say other layers state their own retention figure in `suites.ts`, and that the wrapper loops over `JEST_SHARDS`.
- `scripts/mutation/stryker-run.ts` is a graph neighbor. This file doesn't show how the two interact.
- `tests/support/knobs.ts` is a neighbor. This file doesn't show how the two interact.
- `tests/unit/scripts/testing/machine-budget.test.ts` is the unit test for this module.
- `tests/support/global-setup.ts` starts the `mongod` that `PROCESS_BASELINE_MB` accounts for.
- `tests/support/setup-environment.ts` is why `.env` is not merged into `process.env`.

## Notes
- `.env` is deliberately read with `parseEnv` and never merged into `process.env`. The script passes its environment to every jest it spawns, so merging would put the app's real rate limits in place before `setup-environment.ts` can raise them. The concurrency suites would then get 429s.
- `MAX_SHARD_PEAK_MB` is a guard rail. A memory-constrained machine should set `JEST_PROCESS_BUDGET_MB` explicitly below it.
- The retention and baseline figures were measured on 2026-09-15. One run of 19 integration files peaked at 2407 MB RSS.
- `MIN_PROCESS_BUDGET_MB` is declared after `processBudgetMb`, which uses it. This is safe because the use happens inside the function body at call time.
- An empty shard makes jest exit non-zero, which is why `clampShards` and `shardCount` cap the shard count at the file count.
