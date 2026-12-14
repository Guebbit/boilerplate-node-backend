---
source: tests/unit/scripts/mutation/ci/waves.test.ts
source_sha256: 24db34c42eba7fdf484b5ca860e447f2af4b75bd04dcabb7fe0973937182a367
context_sha256: f95120fac1c74557e284eca6dd82a91b1dd341e01039848540ab4e1a102fb166
generated_at: 2026-12-14T09:29:15.540156+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/waves.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/waves.ts`, the planner for the GitHub mutation-testing sweep. The central invariant under test is that no line of the mutation scope is ever dropped as shards are built, split, retried or carried over. Every test either checks that coverage survives a step or checks the rule that turns a shard's outcome into its next state.

## Key elements
- **Helpers**
  - `file(name, lines)` builds a `ScopeFile` whose `physicalLines` is `lines` × 1.2, rounded.
  - `coverage(units)` returns the sorted line numbers each file is covered by, via `spanOf`.
  - `allLines(n)` returns `1..n`.
  - `everyShard(plan)` returns shards plus backlog.
  - `outcomes(entries)` builds a `Map` of shard name to outcome.
  - `planOf` (inside `nextWave`) builds a one-wave plan with an empty backlog.
- **`unitsOf`**: a file that fits `SHARD_LINES` stays whole. A larger file is cut into contiguous slices that cover every physical line exactly once.
- **`splitUnit`**: cuts a unit into `SPLIT_FACTOR` slices over the same lines. A unit too small to split is refused (the test expects no result back).
- **`packUnits`**: each slice gets a shard to itself, because `MUTATION_SLICE` covers the whole run. Shards of whole files never exceed `SHARD_LINES`.
- **`firstWave`**: covers the full scope with unique shard names (first is `w1-000`). It caps a wave at `MAX_SHARDS_PER_WAVE` and moves the rest to `backlog`.
- **`nextWave`**: applies each outcome to the previous plan.
  - `reported` shards are dropped.
  - A timed-out multi-file shard is split into one shard per file.
  - A timed-out single file is sliced over the same lines.
  - An `error` shard, or one with no recorded outcome, is retried unchanged with `errors` incremented, renamed for the new wave. After `MAX_ERROR_RETRIES` it moves to `abandoned`.
  - A timed-out slice too small to split is treated as a crash, so it cannot loop forever.
  - Retries run before the backlog.
- **`outcomeOf(exitCode, hasReport)`**: a report on disk wins over the exit code and gives `reported`. Exit codes 124 and 137 without a report give `timeout`. Anything else without a report gives `error`.
- **`strykerArguments`**: returns `{ mutate, slice }`. `mutate` is a comma-joined file list. `slice` is `''` for whole files, or `"from-to"` (e.g. `40-90`) for a slice.

## Relationships
Imports types and functions only from `scripts/mutation/ci/waves`, the module under test. The listed graph neighbors (audit, contracts, docs scripts and `scripts/mutation/baseline.ts`) are not imported or referenced in this file.

## Notes
- Coverage is compared in physical lines (`physicalLines`), not the non-blank `lines` count that `packUnits` uses for the shard-size cap.
- Test titles interpolate the constants (`SPLIT_FACTOR`, `MAX_ERROR_RETRIES`, `MAX_SHARDS_PER_WAVE`), so the names follow the production values.
