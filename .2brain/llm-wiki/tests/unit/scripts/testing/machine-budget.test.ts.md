---
source: tests/unit/scripts/testing/machine-budget.test.ts
source_sha256: 38924efb35b8bffa68cd65ef84aea953b152d3a4ff2687f7d86fe1b6eea37cd1
context_sha256: 8df503d14cf088a473fb79d9292b9d397b23e46f4f4e219b414d7129d5248645
generated_at: 2026-12-24T23:45:01.379773+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/machine-budget.test.ts

## Purpose
Unit tests for the sizing arithmetic in `scripts/testing/machine-budget.ts`, which decides how much memory, how many shards and how many workers a `npm run test:*` suite may use. The tests assert both failure directions: too high a budget risks an OOM kill mid-file, and too low a budget makes a strong machine pay sharding overhead it doesn't need.

## Key elements
- **`positiveInteger`**: tests that it accepts trimmed positive integers and returns `undefined` for zero, negatives, decimals, blanks, words and `undefined`.
- **`environmentKnob`**: tests that it reads a positive integer from the real process environment (set via `setProcessEnvironment`). Bad values are treated as unset rather than zero, because a zero worker count or zero-file shard would be a green run that tests nothing.
- **`availableMemoryMb`**: checks the result is positive and no greater than `os.totalmem()` in MB.
- **`processBudgetMb`**: an explicit override wins outright, and the result is never below `MIN_PROCESS_BUDGET_MB`.
- **`shardTargetMb`**: caps at `MAX_SHARD_PEAK_MB`, passes modest values through, and raises tiny values to `MIN_PROCESS_BUDGET_MB`.
- **`filesPerShard`**: spends only what is left after `PROCESS_BASELINE_MB` and never returns 0. A regression case uses `SUITES.contract` vs `SUITES.integration` `fileRetentionMb`. 68 contract files must split into more than one shard, and the integration figure keeps them in one.
- **`shardCount`**: table-driven splits, capped at the file count. A count of 0 (jest's `--listTests` returned nothing) gives 1 shard.
- **`clampShards`**: caps an override at the file count so no shard runs empty, floors at 1, and treats an unknown file count (0) as 1.
- **`parseShardSelector`**: parses a 1-based `i/n` selector. Malformed input returns `undefined`, so a typo runs the whole layer.
- **`sliceShards`**: splits memory-driven shards across CI jobs. The tests check that every shard runs exactly once across jobs, that the total is capped at the file count, and that a job past the cap gets an empty `mine`.
- **`heapCapMb`**: gives a lone process the whole budget, divides it across concurrent processes, and floors rather than rounds.
- **`workerCount`**: tests the override, the clamp-with-warning, the footprint (`workerFootprintMb`: recycle limit plus cold peak, not the peak alone), the minimum of 1, and the core-count bound.
- **"the two machines" scenarios**: a 30,000 MB machine runs a 75-file integration layer (`INTEGRATION_FILES`) in one shard. A 2,600 MB machine is sharded.

## Relationships
- Imports every function and constant under test from `scripts/testing/machine-budget.ts`.
- Reads `SUITES` from `scripts/testing/suites.ts`, using the `contract` and `integration` entries' `serialized` flag and `fileRetentionMb`.
- Uses `setProcessEnvironment` from `tests/support/environment.ts` to set env vars for the `environmentKnob` tests.
- Uses `expectWarning` from `tests/support/expect-warning.ts` to assert the `JEST_WORKERS=…` warnings emitted by `workerCount`.

## Notes
- Several tests encode measured figures in comments, for example 68 contract files running out of heap in one 8000 MB shard, and 19 files peaking at 2407 MB at a 2600 MB budget.
- `availableMemoryMb`, `processBudgetMb()` with no argument and the core-bound `workerCount` test depend on the host machine. They assert bounds, not exact values.
- The `SUITES` test throws if either suite isn't `serialized`, since only serialized suites have `fileRetentionMb`.
