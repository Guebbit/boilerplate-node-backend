---
source: tests/unit/scripts/mutation/ci/waves.test.ts
source_sha256: 24db34c42eba7fdf484b5ca860e447f2af4b75bd04dcabb7fe0973937182a367
context_sha256: 9860e7129164df99d318001f53eb9a8d5301a57435180cfdd1d38cbb8cc2420b
generated_at: 2026-12-24T04:39:39.157790+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/waves.test.ts

## Purpose
Unit tests for the mutation-testing sweep planner (`scripts/mutation/ci/waves`) that the GitHub workflow uses. The central invariant is that no line of the scope is ever dropped. Tests check either that line coverage survives each planning step (slicing, splitting, packing, retrying), or that the single rule mapping a shard failure to its next action behaves correctly.

## Key elements
- **Helpers**
  - `file(name, lines)` builds a `ScopeFile` whose `physicalLines` is `lines` × 1.2, rounded.
  - `coverage(units)` returns the sorted set of covered line numbers per file, using `spanOf`.
  - `allLines(n)` returns the lines 1..n.
  - `everyShard(plan)` joins a plan's `shards` and `backlog`.
  - `outcomes(entries)` builds a `Map` of shard name to `ShardOutcome`.
- **`unitsOf`**
  - A file that fits `SHARD_LINES` stays whole.
  - A bigger file is cut into contiguous slices that cover every physical line exactly once.
- **`splitUnit`**
  - Cuts a unit into `SPLIT_FACTOR` slices over the same lines.
  - A unit too small to split is refused (the test asserts `toBeUndefined`).
- **`packUnits`**
  - Each slice goes in a shard by itself.
  - A shard of whole files never exceeds `SHARD_LINES`.
  - Every file is placed.
- **`firstWave`**
  - Covers every line of the scope.
  - Shard names are unique, and the first is `w1-000`.
  - A wave is capped at `MAX_SHARDS_PER_WAVE`, with the overflow going to `backlog`.
- **`nextWave`**
  - Reported shards are dropped.
  - A timed-out multi-file shard is split into one shard per file.
  - A timed-out single file is sliced into `SPLIT_FACTOR` shards over the same lines.
  - A crashed shard is retried unchanged, renamed for the new wave with `errors` incremented. After `MAX_ERROR_RETRIES` it moves to `abandoned`.
  - A shard with no recorded outcome counts as crashed.
  - A timed-out slice too small to split is treated as a crash.
  - Retries run before the backlog, and shards are renamed `w2-…`.
- **`outcomeOf(exitCode, hasReport)`**
  - A report on disk gives `reported`, whatever the exit code.
  - Exit codes 124 and 137 without a report give `timeout`.
  - Any other code without a report gives `error`.
- **`strykerArguments`**
  - Returns `{ mutate, slice }`.
  - `mutate` is a comma-joined file list.
  - `slice` is `''` for whole files, or `from-to` (for example `40-90`) for a slice, in the form `MUTATION_SLICE` expects.

## Relationships
- The only module under test is the `waves` module in the mutation CI scripts. Its exports used here are the types `CiShard`, `ScopeFile`, `ShardOutcome` and `Unit`, the constants `MAX_ERROR_RETRIES`, `MAX_SHARDS_PER_WAVE`, `SHARD_LINES` and `SPLIT_FACTOR`, and the functions listed above.
- None of the listed graph neighbors (the audit, CI watchdog, contracts, docs and `scripts/mutation/baseline.ts` scripts) are imported or exercised by this file.

## Notes
- Slices are described by `{ from, to }` line spans over `physicalLines`, not non-blank `lines`. Coverage assertions compare against `physicalLines`.
- The test for `packUnits` ties "a slice alone in its shard" to `MUTATION_SLICE` covering the whole run.
- Tests rely on `Array.prototype.toSorted`, so they need a runtime that supports it.
