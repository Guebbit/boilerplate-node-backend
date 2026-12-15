---
source: scripts/testing/machine-budget.ts
source_sha256: 96b56137aba9b03f01d09eddbdf5934257510070b10758fa6130f429f39fbdfc
context_sha256: ce3ef1d35334de26f645bb41aac90abe08de9ad6f7b9eec38c23cf736e79ccb5
generated_at: 2026-12-14T10:15:57.181381+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
Single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable` via `process.availableMemory()`, not `os.totalmem()`) and the caller's declared per-unit cost, then derives worker counts, per-process heap caps, and shard counts. An explicit environment variable always overrides any heuristic here.

## Key elements
- `availableMemoryMb()` – memory a new workload can claim, in MB; cgroup-aware, floored at 1 and capped at total RAM.
- `environmentKnob(name)` – reads a sizing knob as a positive integer from `process.env` first, then from `.env`; undefined if unset, empty or invalid.
- `positiveInteger(value)` – parses a string into a positive integer or undefined.
- `readEnvironmentFile` / `environmentFileValues` (internal) – parse the repo-root `.env` once with `parseEnv`, without merging into `process.env`.
- `PROCESS_BASELINE_MB` (1100) and `PER_FILE_RETENTION_MB` (70) – measured jest process baseline and per-test-file memory retention; these make sharding necessary.
- `MIN_PROCESS_BUDGET_MB` – floor for a process budget (baseline plus one file).
- `MAX_SHARD_PEAK_MB` (8192) – guard rail capping a single shard's size, so an idle machine does not produce one huge shard.
- `processBudgetMb(override?)` – per-process budget: the override, else available memory minus a 2048 MB OS reserve, floored at the minimum.
- `shardTargetMb(budgetMb)` – budget clamped between the minimum and `MAX_SHARD_PEAK_MB`.
- `filesPerShard(targetMb)` – how many test files one jest process may run (at least 1).
- `shardCount(fileCount, perShard)` – number of sequential jest processes needed, between 1 and the file count.
- `clampShards(override, fileCount)` – clamps an explicit `JEST_SHARDS` to the file count so no shard is empty (an empty shard makes jest exit non-zero).
- `parseShardSelector(value)` – parses `JEST_SHARD=<i>/<n>` (1-based) for CI matrix jobs.
- `sliceShards(selector, memoryShards, fileCount)` – returns the total shard count and the 1-based shard numbers one matrix job runs (every `count`-th shard starting at `index`).
- `workerCount({ peakMb, cpuReserve, override })` – worker pool size bounded by both cores (minus reserve) and RAM (available minus the OS reserve, divided by per-worker peak); minimum 1, override wins.
- A V8 old-space cap helper for a spawned jest process is also defined, with a `workers` parameter that divides the budget among concurrent processes. Its body is not covered here.

## Relationships
- `scripts/testing/run-suite.ts` and `scripts/mutation/stryker-run.ts` are the likely consumers of these sizing functions; they run jest and Stryker and so need worker, heap and shard numbers.
- `tests/support/knobs.ts` is a related neighbor for the environment knobs.
- `tests/unit/scripts/testing/machine-budget.test.ts` is the unit test for this module.

## Notes
- `.env` is parsed with `parseEnv` and not `process.loadEnvFile()`. This keeps real app rate limits out of the environment passed to spawned jest processes, which would otherwise make the concurrency suites get 429s.
- The constants `PROCESS_BASELINE_MB` and `PER_FILE_RETENTION_MB` come from a measurement on 2026-09-15 (a 19-file shard peaking at 2407 MB RSS).
- At 8 GB, one shard can hold about 101 files, so most layers run unsharded. Memory-constrained machines are expected to set `JEST_PROCESS_BUDGET_MB` explicitly rather than rely on the ceiling.
- `JEST_SHARDS` (a count looped over in one process) and `JEST_SHARD=i/n` (one slice for one CI job) are different knobs.
- `fileCount <= 0` clamps to 1 shard rather than dividing by zero.
