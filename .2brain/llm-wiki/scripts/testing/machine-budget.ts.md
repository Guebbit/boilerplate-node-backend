---
source: scripts/testing/machine-budget.ts
source_sha256: 2fb7404022d1aa6047e49d6ffc47fa416b4653d15942aa38f7e158ad0bae3270
context_sha256: ce3ef1d35334de26f645bb41aac90abe08de9ad6f7b9eec38c23cf736e79ccb5
generated_at: 2026-12-19T04:33:46.854366+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
Single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable` via `process.availableMemory()`, not `os.totalmem()`) and the caller's declared per-unit cost, then produces worker counts, per-process heap caps, and shard counts. An explicit environment variable always beats the heuristics. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.

## Key elements
- `availableMemoryMb()`: available memory in MB, capped at total RAM and at least 1. Uses libuv's answer, so it is cgroup-aware.
- `environmentKnob(name)`: reads a positive-integer sizing knob from the real environment first, then from `.env`. Returns `undefined` if unset or invalid.
- `positiveInteger(value)`: parses a positive integer from a string, or returns `undefined`.
- `.env` handling: the file is read once at module load with `parseEnv`. It is not merged into the environment. Merging would hand the app's real rate limits to spawned jest processes before the test setup could raise them, and the concurrency suites would then get 429s.
- Constants:
  - `OS_RESERVE_MB` (2048, not exported): headroom left for the OS, containers and an editor.
  - `PROCESS_BASELINE_MB` (1100): cost of a jest process plus the in-process `mongod` before any test file runs.
  - `PER_FILE_RETENTION_MB` (70): memory each executed test file leaves behind in a non-recycling process. This is what makes sharding necessary.
  - `MIN_PROCESS_BUDGET_MB`: baseline plus one file's retention.
  - `MAX_SHARD_PEAK_MB` (8192): guard rail on shard size, not a target.
  - `RECYCLE_LIMIT_MB` (1024): value for jest's `--workerIdleMemoryLimit`.
- `processBudgetMb(override?)`: per-process budget. An override wins. Otherwise it is available memory minus the OS reserve, floored at `MIN_PROCESS_BUDGET_MB`.
- `shardTargetMb(budgetMb)`: the budget capped by `MAX_SHARD_PEAK_MB` and floored at the minimum.
- `filesPerShard(targetMb)`: how many test files one jest process may run, at least 1.
- `shardCount(fileCount, perShard)`: sequential shards a layer needs, between 1 and `fileCount`.
- `clampShards(override, fileCount)`: clamps an explicit `JEST_SHARDS` to the file count so no shard is empty. An empty shard exits non-zero with "No tests found".
- `parseShardSelector(value)`: parses `JEST_SHARD=i/n` (1-based, `1 <= i <= n`) for CI matrix jobs. Returns `undefined` if invalid.
- `sliceShards(selector, memoryShards, fileCount)`: splits the memory-driven shards across matrix jobs. Returns `{ total, mine }`, where `mine` holds the 1-based shard numbers this job runs (every `count`-th one, starting at `index`).
- `workerFootprintMb(peakMb)`: per-worker budget, `RECYCLE_LIMIT_MB` plus the measured cold peak.
- A worker-count function follows, taking `peakMb`, `cpuReserve`, `budgetMb` and `override`. It is bounded by cores and memory, and an override below a worker's footprint is clamped with a one-line message. It is cut off in the visible source, so its name isn't shown here.

## Relationships
The listed neighbors are `scripts/testing/run-suite.ts`, `scripts/mutation/stryker-run.ts`, `tests/support/knobs.ts` and `tests/unit/scripts/testing/machine-budget.test.ts`. The visible source doesn't show how they interact with this module, though the module is clearly meant for the test runners and has a unit test.

## Notes
- The memory figures are measured, dated 2026-09-15: a 19-file shard peaked at 2407 MB RSS.
- `MAX_SHARD_PEAK_MB` is deliberately high. At 8 GB a shard holds about 101 files, so a machine with real headroom runs a layer in one shard and `--shard` is not passed. Memory-constrained machines should set `JEST_PROCESS_BUDGET_MB` explicitly instead of relying on the ceiling.
- `JEST_SHARDS` (a count looped over in one process) is distinct from `JEST_SHARD=i/n` (one slice per CI machine).
- Where it matters, `fileCount <= 0` clamps to 1 shard rather than dividing by zero.
- A worker's cold peak inside one file (ts-jest compiling from a cold cache) is not bounded by `RECYCLE_LIMIT_MB`, because jest recycles workers only between files.
