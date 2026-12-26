---
source: scripts/testing/machine-budget.ts
source_sha256: 57c68cae317c0a2f4c0b785b6e1c542ed7aa753fc16aae7fc93fe0e33e171d9e
context_sha256: a3c24d3cd23292e2a1835c9f99954129d1e814954b2424085332ef644870f75d
generated_at: 2026-12-24T23:34:48.233243+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
Single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable` via `process.availableMemory()`, not `os.totalmem()`) plus the caller's declared per-unit cost, and derives worker counts, per-process heap caps, and shard counts. An explicit environment variable always beats the heuristics. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.

## Key elements
- `availableMemoryMb()`: memory a new workload can claim, in MB. It is capped at total RAM, floored at 1, and is cgroup-aware inside containers.
- `environmentKnob(name)`: reads a positive-integer sizing knob from the real environment first, then `.env`. Returns `undefined` if the value is unset, empty or invalid.
- `positiveInteger(value)`: parses a positive integer, or returns `undefined`.
- `.env` handling: the file is read once at module load with `parseEnv`. It is not merged into the environment, so the app's real rate limits don't reach spawned jest processes before the test setup can raise them.
- Constants:
  - `PROCESS_BASELINE_MB` (1100): the cost of a jest process plus its in-process `mongod`.
  - `PER_FILE_RETENTION_MB` (70): what each integration test file leaves behind in a process.
  - `MIN_PROCESS_BUDGET_MB`: baseline plus one file's retention.
  - `MAX_SHARD_PEAK_MB` (8192): a guard rail on shard size, not a target.
  - `RECYCLE_LIMIT_MB` (1024): the `--workerIdleMemoryLimit` value.
  - An internal `OS_RESERVE_MB` (2048) is subtracted before sizing.
- `processBudgetMb(override?)`: the per-process budget. An override wins. Otherwise it is available memory minus the OS reserve, floored at `MIN_PROCESS_BUDGET_MB`.
- `shardTargetMb(budgetMb)`: the budget clamped between the minimum and `MAX_SHARD_PEAK_MB`.
- `filesPerShard(targetMb, retentionMb)`: how many files one process may run before handing over. At least 1.
- `shardCount(fileCount, perShard)`: how many sequential jest processes a layer needs. It is between 1 and the file count.
- `clampShards(override, fileCount)`: clamps an explicit `JEST_SHARDS` to the file count, so no shard is empty.
- `parseShardSelector(value)`: parses `JEST_SHARD=i/n` (1-based, `1 <= i <= n`) for CI matrix jobs.
- `sliceShards(selector, memoryShards, fileCount)`: picks which jest shards one matrix job runs. It returns the total shard count and the 1-based shard numbers (`mine`) for this job.
- `workerFootprintMb(peakMb)`: the per-worker budget, which is `RECYCLE_LIMIT_MB` plus the measured cold peak.
- The worker-count function (its signature takes `peakMb`, `cpuReserve`, `budgetMb` and `override`) is documented as bounding workers by both cores and memory. It clamps an override that would starve a worker below its footprint. The rest of the file is not visible here.

## Relationships
- `scripts/testing/run-suite.ts` and `scripts/testing/suites.ts`: the runner side of the sizing. `suites.ts` is referenced as the place where other layers state their own per-file retention figure (such as contract files). The runner consumes the shard and worker numbers. The exact call sites are not visible here.
- `scripts/mutation/stryker-run.ts` and `tests/support/knobs.ts`: neighbors in the dependency graph. They are likely consumers of the exported knob and budget helpers, but that isn't visible in the shown content.
- `tests/unit/scripts/testing/machine-budget.test.ts`: the unit tests for this module.

## Notes
- The memory figures were measured on 2026-09-15 from a `--shard=1/4 --runInBand` run. It ran 19 integration files and peaked at 2407 MB RSS.
- `MAX_SHARD_PEAK_MB` is deliberately high, so a machine with real headroom runs a layer in one shard. Memory-constrained machines are expected to set `JEST_PROCESS_BUDGET_MB` explicitly instead of relying on it.
- `JEST_SHARDS` (a count looped over within one process) is different from `JEST_SHARD` (one slice, for a CI matrix job).
- `jest.config.js` uses the same `parseEnv` approach, for the same reason.
