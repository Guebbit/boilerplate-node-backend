---
source: tests/unit/scripts/mutation/ci/waves.test.ts
source_sha256: 24db34c42eba7fdf484b5ca860e447f2af4b75bd04dcabb7fe0973937182a367
context_sha256: 0ce4369ff182dc0fb367cb4567485453dfc8c1c2fa510158399b3d2d1fccf88a
generated_at: 2026-12-14T14:14:41.322059+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/waves.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/waves.ts`, the planner behind the GitHub mutation-testing sweep. The central invariant is that no line of the scope is ever dropped: tests check that coverage survives each planning step, and that failures (timeout, crash, missing report) are converted into the correct next-wave shards.

## Key elements
- **Helpers**
  - `file(name, lines)` builds a `ScopeFile` whose `physicalLines` is `round(lines * 1.2)`.
  - `coverage(units)` returns the sorted set of covered lines per file, computed from `spanOf`.
  - `allLines(n)` returns `1..n`.
  - `everyShard(plan)` combines a plan's shards and backlog.
  - `outcomes(...)` builds a `Map` of shard name to `ShardOutcome`.
- **`unitsOf`**: a file that fits `SHARD_LINES` stays whole. A bigger file is cut into contiguous slices that cover every physical line exactly once.
- **`splitUnit`**: cuts a unit into `SPLIT_FACTOR` slices over the same lines. A unit too small to split is refused (the test expects an undefined result).
- **`packUnits`**: puts each slice alone in its shard. Shards of whole files never exceed `SHARD_LINES`, and no file is lost.
- **`firstWave`**: covers every line of the scope with unique shard names (the first is `w1-000`). It caps `shards` at `MAX_SHARDS_PER_WAVE` and puts the rest in `backlog`.
- **`nextWave`**:
  - A reported shard is dropped.
  - A timed-out multi-file shard becomes one shard per file.
  - A timed-out single file is sliced over the same lines.
  - A crashed shard is retried as-is, with `errors` incremented and renamed for wave 2, up to `MAX_ERROR_RETRIES`. After that it moves to `abandoned`.
  - A shard with no recorded outcome counts as a crash.
  - A timed-out slice too small to split is retried as a crash, not forever.
  - Retries run before the backlog, and shards are renamed for the new wave.
- **`outcomeOf(exitCode, hasReport)`**: a report on disk gives `reported` regardless of exit code. Exit codes 124 and 137 without a report give `timeout`. Anything else without a report gives `error`.
- **`strykerArguments`**: returns `{ mutate, slice }`. `mutate` is the comma-joined file list. `slice` is `''` for whole files, or `from-to` (e.g. `40-90`) for a slice, as `MUTATION_SLICE` expects.

## Relationships
The only module under test is `scripts/mutation/ci/waves`. The test imports its types (`CiShard`, `ScopeFile`, `ShardOutcome`, `Unit`) and functions/constants from it. The listed graph neighbors (audit, contracts and docs scripts) are not imported or exercised by this file.

## Notes
- A slice's `MUTATION_SLICE` covers the whole run, so a slice must be alone in its shard (`packUnits` test).
- Coverage is measured in `physicalLines` (non-blank count plus about a fifth), not the non-blank `lines` count.
- An exit code is not trusted over a report on disk: a report wins even on exit 1 or 124.
