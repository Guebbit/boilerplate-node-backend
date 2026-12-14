---
source: scripts/mutation/ci/waves.ts
source_sha256: 6b0fe375b6aa9d30f3be0c99b72c2284cf30c743f542f9a7d3c133e5d4a28820
context_sha256: 275ec0b9ca6a7782fe34caf60a0894e51a86c1788370c8721bd250792b5da729
generated_at: 2026-12-14T07:21:19.458703+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/waves.ts

## Purpose

The pure planner for the GitHub mutation-testing sweep. It decides what each wave's matrix runs and what a failed shard becomes next. Per-line cost varies about 10× between files and can't be predicted cheaply, so the plan is allowed to be wrong. A shard that runs out of time comes back as smaller pieces in the next wave. The CLI (`cli.ts`) does all reading and writing; this module only computes.

## Key elements

- **Constants**
  - `MAX_SHARDS_PER_WAVE` (256) is GitHub's matrix job cap.
  - `SHARD_LINES` (200) is the non-blank-line budget per shard and the slice size for big files.
  - `SPLIT_FACTOR` (4) is how many pieces a timed-out shard is cut into.
  - `MAX_ERROR_RETRIES` (1) is how many times the same work may fail for a non-timeout reason before it is abandoned.
  - `MIN_SLICE_LINES` (8) is private. Slices shorter than `SPLIT_FACTOR * 8` lines are not split further.
- **Types**
  - `ScopeFile` is a file with `lines` (non-blank, the cost proxy) and `physicalLines` (all lines, which slice numbers index).
  - `Unit` is a `ScopeFile` plus an optional `slice`.
  - `CiShard` is `{ name, units, errors }`, with names like `w<wave>-<index>`.
  - `ShardOutcome` is `'reported' | 'timeout' | 'error'`.
  - `WavePlan` is `{ wave, scope, shards, backlog, abandoned }`, uploaded as each wave's plan artifact.
- **`spanOf(unit)`** returns the unit's slice, or the whole file as `1..physicalLines`.
- **`unitsOf(file)`** keeps a file whole if `lines <= SHARD_LINES`. Otherwise it cuts the file into `ceil(lines / SHARD_LINES)` slices.
- **`splitUnit(unit)`** cuts a unit into `SPLIT_FACTOR` slices, or returns `undefined` if it is too small.
- **`packUnits(units)`** puts each slice in its own shard. Whole files are packed first-fit-decreasing up to `SHARD_LINES`. Slice shards come first in the result, and the shards are unnamed.
- **`firstWave(scope)`** builds wave 1 from the whole scope.
- **`nextWave(previous, outcomes)`** builds the following wave from each previous shard's retry (via private `retryOf`) followed by the old backlog. It accumulates `abandoned` work.
- **`outcomeOf(exitCode, hasReport)`** returns `'reported'` if a report exists. Otherwise exit codes 124 and 137 mean `'timeout'` and anything else means `'error'`.
- **`strykerArguments(shard)`** returns the comma-joined `--mutate` list and the `MUTATION_SLICE` string (`from-to`, or empty).

## Relationships

- Imports the `LineSlice` type from `slice-ignorer.ts`, which is what the `MUTATION_SLICE` range applies to.
- `cli.ts` is the caller that does the file I/O. It feeds scope and outcomes in, and persists the resulting `WavePlan`.
- `merge.ts` uses the plan data (the `scope` carried forward "so the merge can tell a finished file").
- `waves.test.ts` unit-tests this module, and `merge.test.ts` covers the merge side.

## Notes

- **Retry rules** (`retryOf`):
  - `reported` produces no retry.
  - A timeout of a multi-unit shard becomes one shard per unit.
  - A timeout of a single unit becomes `SPLIT_FACTOR` slices, if it is splittable.
  - Anything else (an error, a missing outcome from a lost runner, or an unsplittable timeout) is retried unchanged once, then abandoned.
  - Split and per-unit retries reset `errors` to 0.
- A missing outcome in the map is treated as an error, not a timeout.
- `cut` divides `lines` proportionally across slices (minimum 1), so slice costs stay comparable to whole-file costs.
- Shards beyond 256 go to `backlog`. They are scheduled after the current wave's retries.
- `strykerArguments` reads only the first unit's slice. This is valid because a slice is always packed alone.
- The `SHARD_LINES` cap is hard, unlike the balanced bins in `sharding.ts`.
