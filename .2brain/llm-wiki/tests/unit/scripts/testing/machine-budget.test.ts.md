---
source: tests/unit/scripts/testing/machine-budget.test.ts
source_sha256: 042e60028edfabf8119ac802be23dc6b5fb1a4552f9995fa864eebe29d7c4e1e
context_sha256: 6ebff9573c434fef88c0652f90b0462c06b488b9ff40d36bafb5bfbd90965086
generated_at: 2026-12-19T06:39:21.295513+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/machine-budget.test.ts

## Purpose
Unit tests for `scripts/testing/machine-budget.ts`, the sizing arithmetic behind `npm run test:*`. The functions decide how much memory and how many workers or shards a test suite may use. A wrong answer is costly either way. Too high and the OOM killer takes a worker mid-file. Too low and a strong machine pays sharding overhead it doesn't need. The tests assert both directions.

## Key elements
- **`positiveInteger`**: parses a string to a positive integer, trimming whitespace. Zero, negatives, decimals, blanks, words and `undefined` all give `undefined`.
- **`environmentKnob`**: reads a positive integer from a real environment variable. Invalid values count as unset, never as zero, because a zero worker count or zero-file shard would test nothing and report green.
- **`availableMemoryMb`**: must be positive and no more than total machine memory.
- **`processBudgetMb`**: an explicit override wins outright. Otherwise the result is at least `MIN_PROCESS_BUDGET_MB`.
- **`shardTargetMb`**: caps at `MAX_SHARD_PEAK_MB`, passes modest budgets through, and raises tiny budgets to the floor.
- **`filesPerShard`**: spends the budget left after `PROCESS_BASELINE_MB`, at `PER_FILE_RETENTION_MB` per file. It never returns less than 1.
- **`shardCount`**: ceiling division of files by files per shard. It is capped at the file count, and a file count of 0 gives 1 shard.
- **`clampShards`**: clamps a `JEST_SHARDS`-style override to between 1 and the file count. A file count of 0 gives 1.
- **`parseShardSelector`**: parses `i/n` into a 1-based `{ index, count }`. Malformed or out-of-range input gives `undefined`, so the whole layer runs.
- **`sliceShards`**: splits the memory-driven shards across CI jobs. It returns `{ total, mine }`, where `mine` is the job's inclusive shard range, and every shard runs exactly once. The total is capped at the file count, so a job past it gets an empty `mine`.
- **`heapCapMb`**: divides the budget across concurrent processes, rounding down so workers never jointly exceed it.
- **`workerCount`**: takes `{ peakMb, cpuReserve, budgetMb, override }`. It budgets each worker at `workerFootprintMb` (recycle limit plus cold peak), not the peak alone. It clamps an override that would starve a worker and warns, never returns less than 1, and is bounded by cores minus `cpuReserve`.
- **"the two machines" scenario**: a 30,000 MB machine runs the 75-file integration layer (`INTEGRATION_FILES`) in one shard. A 2,600 MB machine gets more than one shard.

## Relationships
- Imports every function and constant under test from `scripts/testing/machine-budget.ts`.
- Uses `setProcessEnvironment` from `tests/support/environment.ts` (via `@tests/environment`) to set the env var in `environmentKnob` tests.
- Uses `expectWarning` from `tests/support/expect-warning.ts` (via `@tests/expect-warning`) to assert the `JEST_WORKERS=N` clamp warning from `workerCount`.

## Notes
- `availableMemoryMb`, the default `processBudgetMb()` and the core-bound `workerCount` test depend on the host machine, so they assert bounds rather than exact values. They compare against `os.totalmem()` and `os.cpus()`.
- Warnings are asserted with `expectWarning` before the call that emits them.
- The 2,600 MB figure comes from a measured run. In it, 19 files peaked at 2,407 MB RSS and passed, while all 75 in one process hit Node's heap ceiling.
