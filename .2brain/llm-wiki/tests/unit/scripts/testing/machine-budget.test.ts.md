---
source: tests/unit/scripts/testing/machine-budget.test.ts
source_sha256: 4cb42331b1125be7457a6a8630a3c3caf4c4170453ff8b6757be51b427022e91
context_sha256: 19d0245c7b99dd72fbec1b0db0def58d6c4ff992678cfb8e2d57c553eccd11a1
generated_at: 2026-12-14T14:18:16.896917+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/machine-budget.test.ts

## Purpose
Unit tests for the sizing arithmetic in `scripts/testing/machine-budget.ts`, which decides how much of the machine a `npm run test:*` suite may use (workers, shards, heap caps). The tests assert both failure directions: budgets too high (OOM kills a worker mid-file) and too low (a strong machine pays unnecessary sharding overhead).

## Key elements
- **`positiveInteger`**: parses trimmed positive integers; zero, negatives, decimals, blanks, words and `undefined` all yield `undefined`.
- **`environmentKnob`**: reads a positive integer from the real environment. Invalid values count as unset, because a zero worker count or zero-file shard would run nothing and report green.
- **`availableMemoryMb`**: must be positive and no greater than `os.totalmem()` in MB.
- **`processBudgetMb`**: an explicit override wins outright; otherwise the result is at least `MIN_PROCESS_BUDGET_MB`.
- **`shardTargetMb`**: caps at `MAX_SHARD_PEAK_MB`, passes modest budgets through, and raises tiny ones to `MIN_PROCESS_BUDGET_MB`.
- **`filesPerShard`**: files that fit after `PROCESS_BASELINE_MB`, at `PER_FILE_RETENTION_MB` each. Never returns less than 1.
- **`shardCount`**: ceiling division of files by files per shard. It never exceeds the file count, and a file count of 0 (jest listed nothing) gives 1 shard.
- **`clampShards`**: bounds a `JEST_SHARDS`-style override to between 1 and the file count, so no shard runs empty. An unknown file count (0) gives 1.
- **`parseShardSelector`**: parses a 1-based `i/n` selector into `{ index, count }`. Malformed input returns `undefined`, so a typo runs the whole layer.
- **`sliceShards`**: spreads memory-driven shards across CI jobs, e.g. 5 shards over 4 jobs gives 8 total with 2 per job. Every shard runs exactly once, the total is capped at the file count, and a job past that cap gets an empty `mine`.
- **`heapCapMb`**: the whole budget for a lone process, divided across concurrent processes and floored.
- **`workerCount`**: an explicit override wins; otherwise bounded by memory and by cores minus `cpuReserve`, and never below 1.
- **"the two machines" scenarios**: a 30,000 MB machine runs the 75-file integration layer (`INTEGRATION_FILES`) in one shard. A 2,600 MB machine, the figure measured green, is split into several shards.

## Relationships
- Imports the functions and constants listed above from `scripts/testing/machine-budget.ts`, the module under test.
- Uses `setProcessEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set environment variables for the `environmentKnob` tests.
- Also reads `node:os` (`totalmem`, `cpus`) to compute expected bounds.

## Notes
- `availableMemoryMb`, `processBudgetMb()` without an argument, and the `workerCount` core bound depend on the host machine, so those tests assert bounds rather than exact values.
- The `JEST_WORKERS_TEST_ONLY` variable is set directly in the process environment. The file has no cleanup of its own, so any reset must come from the shared test environment setup.
