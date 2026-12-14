---
source: tests/unit/scripts/testing/machine-budget.test.ts
source_sha256: 4cb42331b1125be7457a6a8630a3c3caf4c4170453ff8b6757be51b427022e91
context_sha256: 19d0245c7b99dd72fbec1b0db0def58d6c4ff992678cfb8e2d57c553eccd11a1
generated_at: 2026-12-14T09:33:04.517167+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/machine-budget.test.ts

## Purpose
Unit tests for the sizing arithmetic in `scripts/testing/machine-budget.ts`, which decides how much of the machine a test suite (`npm run test:*`) may use: memory budgets, files per shard, shard counts, worker counts, and heap caps. The tests assert both failure directions: too high a budget risks OOM kills, too low imposes needless sharding overhead on strong machines.

## Key elements
- **`positiveInteger`**: parses trimmed positive integers; zero, negatives, decimals, blanks, non-numeric text and `undefined` all yield `undefined`.
- **`environmentKnob`**: reads a positive integer from the real environment (set through `setProcessEnvironment`). Invalid values are treated as unset, never as zero, because a zero worker or shard count would run nothing and report green.
- **`availableMemoryMb`**: must be positive and no greater than `os.totalmem()` in MB.
- **`processBudgetMb`**: an explicit override wins outright. Otherwise the result is at least `MIN_PROCESS_BUDGET_MB`.
- **`shardTargetMb`**: caps the budget at `MAX_SHARD_PEAK_MB`, passes modest budgets through, and raises tiny ones to `MIN_PROCESS_BUDGET_MB`.
- **`filesPerShard`**: spends the target minus `PROCESS_BASELINE_MB`, divided by `PER_FILE_RETENTION_MB`. Never returns less than 1.
- **`shardCount`**: ceiling division, capped at the file count. A count of 0 (jest could not list tests) gives 1 shard.
- **`clampShards`**: clamps an override to between 1 and the file count so no shard runs empty. An unknown file count (0) gives 1.
- **`parseShardSelector`**: parses a 1-based `i/n` string into `{ index, count }`. Malformed or out-of-range values return `undefined`, so the whole layer runs.
- **`sliceShards`**: splits memory-driven shards across CI jobs, returning `{ total, mine }`. Each shard stays at single-machine size, every shard runs exactly once across jobs, and the total is capped at the file count. A job beyond that gets an empty `mine`.
- **`heapCapMb`**: divides the budget across concurrent processes, flooring the result. Defaults to a single process.
- **`workerCount`**: an override wins. Otherwise the count is at least 1 and bounded by both memory and cores minus `cpuReserve`.
- **"The two machines" scenarios**: a 30,000 MB machine runs the 75-file integration layer (`INTEGRATION_FILES`) in one shard. A 2,600 MB machine must split it into several.

## Relationships
- Imports every function and constant under test from `scripts/testing/machine-budget.ts`. The test file only exercises that module.
- Imports `setProcessEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set environment variables for `environmentKnob` tests.

## Notes
- Several tests depend on the real host: `availableMemoryMb`, `processBudgetMb()` with no override, and `workerCount` all read `os` values.
- The 2,600 MB figure is documented in the file as the measured-green budget: 19 files peaked at 2407 MB RSS, while all 75 in one process hit Node's heap ceiling.
- `environmentKnob` tests use the variable `JEST_WORKERS_TEST_ONLY`.
- Many cases guard against "green but tested nothing" outcomes, such as empty shards, zero workers, or "No tests found" exits.
