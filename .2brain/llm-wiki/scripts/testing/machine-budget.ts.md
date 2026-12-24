---
source: scripts/testing/machine-budget.ts
source_sha256: 57c68cae317c0a2f4c0b785b6e1c542ed7aa753fc16aae7fc93fe0e33e171d9e
context_sha256: a3c24d3cd23292e2a1835c9f99954129d1e814954b2424085332ef644870f75d
generated_at: 2026-12-24T23:23:02.110090+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/machine-budget.ts

## Purpose
This file is the single place that decides how hard the test runners may push the current machine. It reads available memory (`MemAvailable` through `process.availableMemory()`, not `os.totalmem()`) and the caller's declared per-unit cost. From those it sizes worker counts, per-process heap caps, and shard counts. An explicit environment variable overrides any heuristic here. The one exception is `JEST_WORKERS`, which is clamped to what the memory budget can feed.

## Key elements
- `availableMemoryMb()`: memory a new workload can claim, in MB. It uses `process.availableMemory()`, which counts reclaimable page cache and respects cgroup limits. The result is capped at total RAM and is at least 1.
- `environmentKnob(name)`: reads a sizing knob as a positive integer. The real environment wins over `.env`.
- `positiveInteger(value)`: parses a positive integer, or returns `undefined` for unset, empty or invalid input.
- `PROCESS_BASELINE_MB` (1100): cost of an idle jest process, which is the runner plus the in-process `mongod`.
- `PER_FILE_RETENTION_MB` (70): memory each executed integration test file leaves behind in a non-recycling jest process. Both figures were measured on 2026-09-15.
- `processBudgetMb(override?)`: spending limit for one jest process. It is available memory minus a 2048 MB OS reserve, floored at `MIN_PROCESS_BUDGET_MB` (baseline plus one file's retention). An explicit override wins outright.
- `MAX_SHARD_PEAK_MB` (8192): guard rail on shard size, not a target. It stops an idle machine from sizing one huge shard.
- `shardTargetMb(budgetMb)`: the budget capped by `MAX_SHARD_PEAK_MB`, with the same floor.
- `filesPerShard(targetMb, retentionMb)`: files one jest process may run before it must exit, at least 1.
- `shardCount(fileCount, perShard)`: number of sequential jest processes a layer needs. It is at least 1 and never more than the file count.
- `clampShards(override, fileCount)`: clamps a `JEST_SHARDS` override to the file count so no shard is empty. An empty shard prints "No tests found" and exits non-zero.
- `parseShardSelector(value)`: parses `JEST_SHARD=i/n` (1-based) for a CI matrix job. It returns `undefined` if the value is malformed or `i` is out of range.
- `sliceShards(selector, memoryShards, fileCount)`: splits the memory-driven shards across matrix jobs. It returns the total shard count and the 1-based shard indices this job runs, taking every `count`-th shard from `index`.
- `RECYCLE_LIMIT_MB` (1024): value for `--workerIdleMemoryLimit`. It acts as a backstop for leaks, not a routine restart.
- `workerFootprintMb(peakMb)`: per-worker budget, which is `RECYCLE_LIMIT_MB` plus the measured cold peak.
- Worker-count sizing (documented as bounded by both cores and memory) follows these helpers. It takes `peakMb`, `cpuReserve`, `budgetMb` and `override` options. Its code is cut off in the source I was given, so I can't describe it further.

## Relationships
- `scripts/testing/run-suite.ts` and `scripts/testing/suites.ts` are the runner and suite definitions that rely on these sizing functions. The file's docs say `suites.ts` states the per-file retention figures for other layers, such as contract files, which keep more than integration files.
- `scripts/mutation/stryker-run.ts` is a neighbor in the dependency graph. The visible portion doesn't show how it uses this module.
- `tests/support/knobs.ts` is a graph neighbor. The visible portion doesn't show how the two interact.
- `tests/unit/scripts/testing/machine-budget.test.ts` is the unit test for this module.

## Notes
- `.env` is parsed with `parseEnv` and is never merged into `process.env`. The script passes its environment to every jest it spawns, so merging would put the app's real rate limits in place before `tests/support/setup-environment.ts` can raise them. The concurrency suites would then get 429s on their own fixtures. Only the sizing knobs are read from the parsed result.
- `.env` is read once at module load. A missing file gives `{}`, which is the normal case in CI.
- A one-off shell variable beats `.env`, for example `JEST_WORKERS=1 npm run test:integration`.
- `JEST_SHARDS` (a count the wrapper loops over in one process) is distinct from `JEST_SHARD=i/n` (one slice per CI machine, with no looping).
- A memory-constrained machine should set `JEST_PROCESS_BUDGET_MB` explicitly. It shouldn't rely on the 8192 MB ceiling.
- On a machine with about 8 GB, one shard takes about 101 integration files or 59 contract files. `--shard` is passed only for a layer with more files than that.
- The worker budget includes the cold-compile peak because jest recycles workers only after a file ends. The peak inside a file, such as ts-jest compiling from a cold cache, is not bounded by `RECYCLE_LIMIT_MB`.
