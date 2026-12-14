---
source: scripts/testing/machine-budget.ts
source_sha256: 96b56137aba9b03f01d09eddbdf5934257510070b10758fa6130f429f39fbdfc
context_sha256: ce3ef1d35334de26f645bb41aac90abe08de9ad6f7b9eec38c23cf736e79ccb5
generated_at: 2026-12-14T07:26:15.534479+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
Single place that decides how hard the test runners may push the current machine: worker counts, per-process heap caps, and shard counts. It sizes from currently available memory (`process.availableMemory()`, i.e. `MemAvailable` or the cgroup limit) plus the caller's declared per-unit cost, never `os.totalmem()` alone. An explicit environment variable always wins over any heuristic here.

## Key elements
- `availableMemoryMb()` — available memory in MB, clamped to between 1 and the machine's total.
- `environmentKnob(name)` — reads a positive-integer sizing knob from the real environment first, then from `.env`. Returns `undefined` if unset, empty or invalid.
- `positiveInteger(value)` — parses a string into a positive integer, or `undefined`.
- `PROCESS_BASELINE_MB` (1100) — cost of one jest process before it runs any test file (runner plus in-process `mongod`).
- `PER_FILE_RETENTION_MB` (70) — memory each executed test file leaves behind in a non-recycling jest process. This is what makes sharding necessary.
- `MIN_PROCESS_BUDGET_MB` — floor, equal to baseline plus one file's retention.
- `MAX_SHARD_PEAK_MB` (8192) — guard rail on per-shard size, not a target.
- `processBudgetMb(override?)` — per-process budget: the override, or available memory minus a 2048 MB OS reserve, floored at the minimum.
- `shardTargetMb(budgetMb)` — the budget capped by `MAX_SHARD_PEAK_MB` and floored at the minimum.
- `filesPerShard(targetMb)` — how many test files one jest process may run before handing over (at least 1).
- `shardCount(fileCount, perShard)` — sequential shard count for a layer, between 1 and the file count.
- `clampShards(override, fileCount)` — clamps an explicit `JEST_SHARDS` value so no shard is empty.
- `parseShardSelector(value)` — parses `JEST_SHARD=<i>/<n>` (1-based, `1 <= i <= n`) for a CI matrix job. Returns `undefined` if malformed.
- `sliceShards(selector, memoryShards, fileCount)` — splits a layer's memory-driven shards across matrix jobs. Returns the total shard count and the 1-based shard numbers this job runs (every `count`-th starting at `index`).
- `workerCount({ peakMb, cpuReserve, override })` — worker pool size, the minimum of the core cap (CPUs minus reserve) and the RAM cap ((available − reserve) / per-worker peak), at least 1. An override wins.
- The file continues with a V8 old-space cap helper for spawned jest processes. Its `workers` parameter divides the budget among processes that run at once.

## Relationships
- `scripts/testing/run-suite.ts` and `scripts/mutation/stryker-run.ts` are the runners that need sizing, so they are the likely consumers of these helpers.
- `tests/support/knobs.ts` is a related neighbor. The file's content shows no direct interaction.
- `tests/unit/scripts/testing/machine-budget.test.ts` is the unit test for this module.

## Notes
- `.env` is parsed with `parseEnv` and never merged into `process.env`. Jest children inherit this script's environment, and merging would put the app's real rate limits in place before the test setup could raise them. The concurrency suites would then get 429s.
- `.env` is read once at module load. If it is absent, as is normal in CI, it is treated as empty.
- The sizing constants were measured on 2026-09-15: a 19-file shard peaked at 2407 MB RSS.
- On a machine with enough memory, a layer fits in one shard. In that case `--shard` is not needed and there is no sharding overhead.
- `JEST_SHARDS` is a count that one wrapper process loops over. `JEST_SHARD=i/n` is one slice for a single matrix job, and nothing loops.
- Memory-constrained machines are expected to set `JEST_PROCESS_BUDGET_MB` explicitly rather than rely on the 8192 MB ceiling.
