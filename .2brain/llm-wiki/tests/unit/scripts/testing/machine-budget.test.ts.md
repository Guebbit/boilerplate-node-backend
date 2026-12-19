---
source: tests/unit/scripts/testing/machine-budget.test.ts
source_sha256: 042e60028edfabf8119ac802be23dc6b5fb1a4552f9995fa864eebe29d7c4e1e
context_sha256: 6ebff9573c434fef88c0652f90b0462c06b488b9ff40d36bafb5bfbd90965086
generated_at: 2026-12-19T04:51:06.500833+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/machine-budget.test.ts

## Purpose
Unit tests for `scripts/testing/machine-budget.ts`, the sizing arithmetic behind the `npm run test:*` scripts. The functions decide how much memory and how many workers or shards a test suite may use. The tests check both failure directions. A figure that is too high lets the OOM killer take a worker. A figure that is too low makes a strong machine pay sharding overhead it doesn't need.

## Key elements
- **`positiveInteger`**: tests parsing of strings. Trimmed positive integers are accepted. `0`, negatives, decimals, blanks, words and `undefined` give `undefined`.
- **`environmentKnob`**: reads a positive integer from the real process environment. Invalid values are treated as unset, never as zero, because a zero worker count or zero-file shard would run nothing and still report green.
- **`availableMemoryMb`**: must be positive and no larger than the machine's total memory.
- **`processBudgetMb`**: an explicit override wins outright. The default is never below `MIN_PROCESS_BUDGET_MB`.
- **`shardTargetMb`**: caps the budget at `MAX_SHARD_PEAK_MB`, passes modest budgets through, and raises tiny budgets to `MIN_PROCESS_BUDGET_MB`.
- **`filesPerShard`**: subtracts `PROCESS_BASELINE_MB` and divides by `PER_FILE_RETENTION_MB`. It never returns less than 1.
- **`shardCount`**: ceiling division of files by files per shard. It is never more than the file count. A file count of 0 gives 1 shard, which avoids a divide-by-zero when `--listTests` returned nothing.
- **`clampShards`**: bounds a shard-count override to between 1 and the file count. A shard beyond the file count would print "No tests found" and exit non-zero. An unknown file count (0) gives 1.
- **`parseShardSelector`**: parses a 1-based `i/n` selector, with whitespace allowed. Malformed input gives `undefined`, so a typo runs the whole layer instead of an invented slice.
- **`sliceShards`**: splits the memory-driven shards across CI jobs. It returns `{ total, mine }`, where `mine` is that job's shard range. Every shard runs exactly once across the jobs. The total is capped at the file count, so a job past it gets `mine: []`.
- **`heapCapMb`**: gives a lone process the whole budget. With several concurrent processes it divides the budget and floors the result.
- **`workerCount`**: takes `{ peakMb, cpuReserve, budgetMb, override }`.
  - A worker is budgeted at `workerFootprintMb(peakMb)`, which is its recycle limit plus the cold peak, not the peak alone.
  - An override that would starve workers is clamped, with a warning naming `JEST_WORKERS=N`.
  - The result is never 0 and never exceeds the core count minus the CPU reserve.
- **"the two machines" scenario**: a 30,000 MB machine runs the 75-file integration layer (`INTEGRATION_FILES`) in one shard. A 2,600 MB machine is split into several shards. 2,600 MB is documented as the figure measured green, where 19 files peaked at 2,407 MB RSS.

## Relationships
- Imports every function and constant under test from `scripts/testing/machine-budget.ts`.
- Uses `setProcessEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to set the `JEST_WORKERS_TEST_ONLY` variable in the `environmentKnob` tests.
- Uses `expectWarning` from `tests/support/expect-warning.ts` (imported as `@tests/expect-warning`). It declares the expected `JEST_WORKERS=…` warnings from `workerCount`.

## Notes
- `availableMemoryMb`, the `processBudgetMb` default and the core-bound `workerCount` test depend on the real host (`os.totalmem()`, `os.cpus()`). They assert bounds, not exact values.
- In the `workerCount` tests, `expectWarning` is called before the call that emits the warning.
