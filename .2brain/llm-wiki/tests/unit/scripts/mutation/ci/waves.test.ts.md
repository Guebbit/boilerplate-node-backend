---
source: tests/unit/scripts/mutation/ci/waves.test.ts
source_sha256: 24db34c42eba7fdf484b5ca860e447f2af4b75bd04dcabb7fe0973937182a367
context_sha256: 1fcab1195f7e4941613797bc1f94dec436615a70ab2b6a29f9e2e23102d985c3
generated_at: 2026-12-19T04:49:33.652969+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/waves.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/waves.ts`, the planner for the GitHub mutation-testing sweep. The core invariant under test is that no line of the scope is ever dropped as shards are split, retried or carried over. The remaining tests cover the one rule that turns a shard failure into its next step.

## Key elements
- **Helpers**
  - `file(name, lines)` builds a `ScopeFile` whose `physicalLines` is `round(lines * 1.2)`.
  - `coverage(units)` maps each file to the sorted set of lines its units cover, using `spanOf`. It is used to assert that nothing was dropped.
  - `allLines(n)` returns the lines 1..n.
  - `everyShard(plan)` joins a plan's `shards` and `backlog`.
  - `outcomes(entries)` builds a `Map` of shard name to `ShardOutcome`.
- **`unitsOf`**
  - A file that fits `SHARD_LINES` stays whole.
  - A bigger file is cut into contiguous slices that cover every physical line exactly once.
- **`splitUnit`**
  - Cuts a unit into `SPLIT_FACTOR` slices over the same lines.
  - A unit too small to split is refused (the test expects the result to be `toBeUndefined`).
- **`packUnits`**
  - A slice is always packed alone, because its `MUTATION_SLICE` covers the whole run.
  - Shards of whole files never exceed `SHARD_LINES`.
- **`firstWave`**
  - Covers the whole scope, with unique shard names; the first is `w1-000`.
  - Caps a wave at `MAX_SHARDS_PER_WAVE` and carries the excess in `backlog`.
- **`nextWave`**
  - A shard that `reported` is dropped.
  - A timed-out multi-file shard is split into one shard per file.
  - A timed-out single file is sliced into `SPLIT_FACTOR` shards over the same lines.
  - A crashed shard is retried unchanged and renamed for the new wave (`w2-000`, with `errors: 1`). After `MAX_ERROR_RETRIES` it moves to `abandoned`.
  - A shard with no recorded outcome counts as crashed.
  - A timed-out slice too small to split is retried as a crash, so it can't loop forever.
  - Retries run before the backlog.
- **`outcomeOf(exitCode, hasReport)`**
  - A report on disk gives `reported`, whatever the exit code.
  - Exit codes 124 and 137 without a report give `timeout`.
  - Any other code without a report gives `error`.
- **`strykerArguments`**
  - Returns `{ mutate, slice }`. `mutate` is a comma-joined file list.
  - `slice` is `''` for whole files, or `'from-to'` (e.g. `'40-90'`) for a slice.

## Relationships
- It imports only from `scripts/mutation/ci/waves` (types `CiShard`, `ScopeFile`, `ShardOutcome`, `Unit` and the functions and constants above).
- The listed graph neighbors (audit, contracts, docs and CI-watchdog scripts) are not imported or exercised here. Any link to them is not visible in this file.

## Notes
- Shard names follow `w<wave>-<index>`. Retried shards are renamed on the next wave, and backlog shards are renamed too (e.g. `w1-900` becomes `w2-001`).
- Tests assert on the exported constants instead of hard-coding numbers, so they follow tuning changes in `waves.ts`.
