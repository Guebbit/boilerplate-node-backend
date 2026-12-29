---
source: scripts/testing/machine-budget.ts
source_sha256: 06c39a8b897fa23dd75109f9e5eee987b0d01f4c435cae2a01d6ef3f6e7b011f
context_sha256: a3c24d3cd23292e2a1835c9f99954129d1e814954b2424085332ef644870f75d
generated_at: 2026-12-29T05:09:40.223897+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
This is the single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable`, not `os.totalmem()`) and the caller's declared per-unit cost. From those it works out worker counts, per-process heap caps and shard counts. An explicit environment variable always wins, because the operator's number is treated as a fact about their machine. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.

## Key elements
- `availableMemoryMb()` returns `process.availableMemory()` in MB, capped at total RAM and floored at 1. It reflects cgroup limits and reclaimable page cache.
- `environmentKnob(name)` reads a positive-integer sizing knob from `process.env` first, then from `.env`. `.env` is parsed with `parseEnv` and never merged into `process.env`.
- `positiveInteger(value)` returns a positive integer, or `undefined` for unset, empty or invalid input.
- `PROCESS_BASELINE_MB` (1100) is the cost of one jest process before any test file runs. It covers the runner and the in-process `mongod`.
- `PER_FILE_RETENTION_MB` (70) is the memory each integration test file leaves behind in a jest process.
- `MIN_PROCESS_BUDGET_MB` is the baseline plus one file's retention.
- `MAX_SHARD_PEAK_MB` (8192) is a guard rail on shard size, not a target.
- `processBudgetMb(override?)` returns the override, or `max(min budget, available − 2048 MB OS reserve)`.
- `shardTargetMb(budgetMb)` clamps the budget between the minimum and `MAX_SHARD_PEAK_MB`.
- `filesPerShard(targetMb, retentionMb)` returns how many files one process may run, with a minimum of 1.
- `shardCount(fileCount, perShard)` returns the number of sequential shards, between 1 and `fileCount`.
- `clampShards(override, fileCount)` clamps a `JEST_SHARDS` override to the file count so no shard is empty.
- `parseShardSelector(value)` parses `JEST_SHARD=i/n` (1-based, `1 <= i <= n`) for CI matrix jobs.
- `sliceShards(selector, memoryShards, fileCount)` returns `{ total, mine }`. `total` is the jest shard total and `mine` is the shard numbers this matrix job runs. The job takes every `count`-th shard starting at `index`.
- `RECYCLE_LIMIT_MB` (1024) is the `--workerIdleMemoryLimit` value.
- `workerFootprintMb(peakMb)` is the recycle limit plus the worker's cold peak.
- The worker-count function begins at the end of the visible content. Its doc says the count is bounded by both cores and memory, and that an explicit override is clamped when it would starve workers. The rest is not shown here.

## Relationships
- Its doc comments refer to per-layer retention figures stated in `suites.ts`, and to `tests/support/global-setup.ts` (the `mongod` it starts) and `tests/support/setup-environment.ts`.
- `scripts/testing/run-suite.ts`, `scripts/testing/suites.ts` and `scripts/mutation/stryker-run.ts` are listed as graph neighbors. The visible part of the file does not show how they use it.
- `tests/support/knobs.ts` is a graph neighbor. The visible part does not show the link.
- `tests/unit/scripts/testing/machine-budget.test.ts` is the unit test file for this module.
- Its docs point to `docs/build/weak-machines.md` and to `jest.config.js`, which has the same `parseEnv` rationale.

## Notes
- `.env` is deliberately not loaded into `process.env`. If it were, the app's real rate limits would reach spawned jest processes before `setup-environment.ts` could raise them, and concurrency suites would get 429s.
- `.env` is read once at module load, and only when the file exists.
- `MAX_SHARD_PEAK_MB` stops an idle machine from sizing one huge shard. A memory-constrained machine should set `JEST_PROCESS_BUDGET_MB` explicitly instead of relying on the ceiling.
- `PROCESS_BASELINE_MB` and `PER_FILE_RETENTION_MB` come from a 2026-09-15 measurement. In that run 19 integration files peaked at 2407 MB RSS.
- An empty shard makes jest exit non-zero ("No tests found"), which is why `clampShards` and `sliceShards` cap totals at the file count.
- `JEST_SHARD` (a single slice for a CI job) is different from `JEST_SHARDS` (a count the wrapper loops over).
