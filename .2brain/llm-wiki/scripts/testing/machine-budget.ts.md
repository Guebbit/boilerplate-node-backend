---
source: scripts/testing/machine-budget.ts
source_sha256: 2fb7404022d1aa6047e49d6ffc47fa416b4653d15942aa38f7e158ad0bae3270
context_sha256: ce3ef1d35334de26f645bb41aac90abe08de9ad6f7b9eec38c23cf736e79ccb5
generated_at: 2026-12-19T06:08:29.857613+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
Single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable`, not `os.totalmem()`) and the caller's declared per-unit cost, then derives worker counts, per-process heap caps and shard counts. An explicit environment variable always beats the heuristics. The one exception is `JEST_WORKERS`, which is clamped to what the budget can feed.

## Key elements
- `availableMemoryMb()` returns `process.availableMemory()` in MB, capped at total RAM and floored at 1. On Linux this honours the cgroup limit in containers.
- `environmentKnob(name)` reads a positive-integer knob from the real `process.env` first, then from `.env`.
- `positiveInteger(value)` parses a trimmed string to a positive integer, or returns `undefined`.
- `.env` is read once at module load with `parseEnv`. It is never merged into `process.env`.
- Constants:
  - `PROCESS_BASELINE_MB` = 1100.
  - `PER_FILE_RETENTION_MB` = 70.
  - `MIN_PROCESS_BUDGET_MB` = baseline + one file's retention.
  - `MAX_SHARD_PEAK_MB` = 8192.
  - `RECYCLE_LIMIT_MB` = 1024.
  - A private `OS_RESERVE_MB` of 2048 is subtracted before sizing.
- `processBudgetMb(override?)` returns the override if given. Otherwise it returns available memory minus the OS reserve, floored at `MIN_PROCESS_BUDGET_MB`.
- `shardTargetMb(budgetMb)` caps the budget at `MAX_SHARD_PEAK_MB` and floors it at the minimum.
- `filesPerShard(targetMb)` is `(target − baseline) / per-file retention`, with a minimum of 1.
- `shardCount(fileCount, perShard)` returns at least 1 and at most `fileCount`. It returns 1 when there are no files.
- `clampShards(override, fileCount)` clamps a `JEST_SHARDS` override to `[1, fileCount]`, so no shard is empty.
- `parseShardSelector(value)` parses `JEST_SHARD=i/n` (1-based, `1 <= i <= n`) into `{index, count}`, or returns `undefined`.
- `sliceShards(selector, memoryShards, fileCount)` splits a layer's memory-driven shards across CI matrix jobs. It returns `{ total, mine }`, where `mine` holds every `count`-th shard starting at `index`.
- `workerFootprintMb(peakMb)` is `RECYCLE_LIMIT_MB + peakMb`.
- A worker-count function follows, taking `peakMb`, `cpuReserve`, `budgetMb` and `override`. It bounds workers by both cores and memory, and clamps an override that would starve a worker. The visible content cuts off partway through its docs, so its name and the rest of the file are not covered here.

## Relationships
- `tests/unit/scripts/testing/machine-budget.test.ts` is the unit test for these sizing functions.
- `scripts/testing/run-suite.ts` and `scripts/mutation/stryker-run.ts` are the likely consumers of the budget. The visible portion of this file only shows that it exports the sizing helpers, so the exact call sites are not confirmed here.
- `tests/support/knobs.ts` is a related neighbor. Its link to this file is not visible in the content shown.

## Notes
- `.env` is read with `parseEnv`, not `process.loadEnvFile()`. Merging it into `process.env` would pass the app's real rate limits to every spawned jest. The concurrency suites would then get 429s before the test setup can raise the limits.
- `MAX_SHARD_PEAK_MB` is a guard rail, not a target. On a machine with real headroom (about 8 GB) a layer runs as one shard and `--shard` is not passed. A memory-constrained machine should set `JEST_PROCESS_BUDGET_MB` explicitly instead of relying on the cap.
- `PROCESS_BASELINE_MB` and `PER_FILE_RETENTION_MB` come from a 2026-09-15 measurement of 19 integration files, which peaked at 2407 MB RSS. Retention per file is why sharding is necessary. Jest keeps what each file's module registry allocated.
- A shard override above the file count would leave an empty shard. Jest exits non-zero on "No tests found", hence `clampShards`.
- `JEST_SHARD` (one slice per CI job) is distinct from `JEST_SHARDS` (a count the wrapper loops over in one process).
- Worker memory is budgeted at the recycle limit plus the cold peak. jest recycles workers only after a file ends, so the in-file peak is not bounded by `RECYCLE_LIMIT_MB`.
