---
source: scripts/mutation/ci/waves.ts
source_sha256: 6b0fe375b6aa9d30f3be0c99b72c2284cf30c743f542f9a7d3c133e5d4a28820
context_sha256: 275ec0b9ca6a7782fe34caf60a0894e51a86c1788370c8721bd250792b5da729
generated_at: 2026-12-14T10:10:21.290124+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/waves.ts

## Purpose

The pure planner for the GitHub mutation-testing sweep. It decides what each wave's matrix runs and turns failed shards into smaller or retried work for the next wave. Per-line mutation cost varies roughly 10× between files and can't be predicted cheaply, so the plan is allowed to be wrong: a shard that times out returns as smaller pieces. The file does no I/O. `cli.ts` reads and writes the artifacts.

## Key elements

- **Constants**
  - `MAX_SHARDS_PER_WAVE` (256) is GitHub's matrix job cap.
  - `SHARD_LINES` (200) is the non-blank-line budget per shard and the slice size for big files.
  - `SPLIT_FACTOR` (4) is how many pieces a timed-out shard is cut into.
  - `MAX_ERROR_RETRIES` (1) is how many non-timeout failures are retried.
  - `MIN_SLICE_LINES` (8) is private.
- **Types**
  - `ScopeFile` holds `file`, `lines` (non-blank, used as the cost proxy) and `physicalLines`.
  - `Unit` is a `ScopeFile` with an optional `slice`.
  - `CiShard` holds `name` (`w<wave>-<NNN>`), `units` and `errors`.
  - `ShardOutcome` is `'reported' | 'timeout' | 'error'`.
  - `WavePlan` holds `wave`, `scope`, `shards`, `backlog` and `abandoned`.
- `spanOf(unit)` returns the unit's slice, or `1..physicalLines` for a whole file.
- `unitsOf(file)` leaves a file whole if `lines <= SHARD_LINES`. Otherwise it slices the file into `ceil(lines / SHARD_LINES)` pieces.
- `splitUnit(unit)` cuts a unit into `SPLIT_FACTOR` slices. It returns `undefined` if the span is under `SPLIT_FACTOR * MIN_SLICE_LINES` lines.
- `packUnits(units)` puts each slice in its own shard. Whole files are packed first-fit-decreasing under the hard `SHARD_LINES` cap. Slice shards come first in the result.
- `firstWave(scope)` builds wave 1 from the whole scope.
- `nextWave(previous, outcomes)` builds the next wave from the retries of the previous wave's shards, followed by the previous backlog. It accumulates `abandoned` across waves.
- `outcomeOf(exitCode, hasReport)` returns `reported` if a report exists. Otherwise exit codes 124 and 137 mean `timeout`, and anything else is `error`.
- `strykerArguments(shard)` returns the comma-joined `--mutate` list and the `MUTATION_SLICE` value (`from-to`, or `''`).

## Relationships

- Imports the `LineSlice` type from `slice-ignorer.ts`. A shard's slice is what `MUTATION_SLICE` carries to that module.
- `cli.ts` is the caller. Per the module doc, it does the reading and writing and uses the planner's pure functions.
- `merge.ts` works with the plan data this file produces, which is carried forward in each wave's plan artifact (the `WavePlan` doc says it holds what "the next wave and the merge need").
- `waves.test.ts` and `merge.test.ts` are the unit tests for this planner and for the merge step.

## Notes

- A retry decision per shard in `retryOf`:
  - `reported` produces no retry.
  - A timeout on a multi-unit shard becomes one shard per unit, with `errors` reset to 0.
  - A timeout on a single unit is split into `SPLIT_FACTOR` slices, unless it is too small to split.
  - Everything else, including a missing outcome (a lost runner), is retried unchanged once with `errors + 1`. After that the shard is abandoned.
- A slice too small to split falls through to the error-retry path, so it is retried once as it is and then abandoned.
- `cut` shares `lines` among the pieces in proportion (minimum 1). This keeps a slice's cost estimate comparable to a whole file's.
- `strykerArguments` reads the slice only from the first unit. This is safe because `packUnits` puts a slice alone in its shard.
- `SHARD_LINES` is a hard cap, unlike the balanced bins in `sharding.ts`. It is based on a measured 0.43 min/line at `--concurrency 2`, doubled for one worker. The doc calls it a floor and expects heavier files to time out and be split.
- Shards over `MAX_SHARDS_PER_WAVE` go to `backlog`, and the next wave runs retries ahead of the backlog.
