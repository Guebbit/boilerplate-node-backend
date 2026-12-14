---
source: tests/unit/scripts/mutation/sharding.test.ts
source_sha256: 13d908f9a2ab2e24bf46d918174145b2b17c22c51b85028e3f5d6a559dbb51c8
context_sha256: 3e2ba21ba01615a136d2a51a5e3228a99e40a01ab94774413131ca4f951b13b8
generated_at: 2026-12-14T09:29:49.576710+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/sharding.test.ts

## Purpose
Unit tests for `packIntoShards` in `scripts/mutation/sharding.ts`, which splits the local full mutation sweep into shards balanced by line count. The tests run against synthetic `{file, lines}` lists and never walk a real directory. The directory-walking half lives in `scripts/mutation/mutate-scope.ts` and has its own test. This mirrors the `check-baseline.ts` / `baseline.ts` split in the same directory.

## Key elements
- `files(...entries)` — local helper that turns `[name, lines]` pairs into `{file, lines}` objects.
- `describe('packIntoShards')` — the only suite. Its cases check that:
  - Every file lands in exactly one shard. The test compares the flattened comma-split `mutate` values and the summed `lines` against the input.
  - An explicit second argument (target lines per shard) overrides the default. 5000 lines at a target of 2500 gives 2 shards.
  - Shard count is `ceil(totalLines / TARGET_LINES_PER_SHARD)`, not the file count. The input is 10 files of 500 lines each.
  - A lopsided input (one 6000-line file plus twenty 50-line files) stays within the bound `max/min lines <= 6000/50`. The huge file is unsplittable, so it sets that ceiling.
  - No shard is empty. A single-file input yields a shard with a non-empty `mutate`.
  - Planning is deterministic. The same input gives `toEqual` results.

## Relationships
- Imports `TARGET_LINES_PER_SHARD` and `packIntoShards` from `scripts/mutation/sharding.ts`, the only code under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. This file doesn't import it or reference it in its code.

## Notes
- Shard objects expose `mutate` (a comma-joined string of files) and `lines` (the shard's line total).
- The balance test's bound is derived from the huge file's size, not an arbitrary number. It holds for any `TARGET_LINES_PER_SHARD`, since a smaller target spreads the tiny files thinner.
- The balance test's comment cites a past failure that motivated the design: one module (`account`) alone set the wall clock for the whole matrix.
