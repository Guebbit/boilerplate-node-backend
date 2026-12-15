---
source: tests/unit/scripts/mutation/sharding.test.ts
source_sha256: 13d908f9a2ab2e24bf46d918174145b2b17c22c51b85028e3f5d6a559dbb51c8
context_sha256: 3e2ba21ba01615a136d2a51a5e3228a99e40a01ab94774413131ca4f951b13b8
generated_at: 2026-12-14T14:15:12.035632+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/sharding.test.ts

## Purpose
Unit tests for `packIntoShards` in `scripts/mutation/sharding.ts`, which splits the local full mutation sweep into shards balanced by line count. The tests run against synthetic `{file, lines}` lists and never walk a real directory. That half lives in `scripts/mutation/mutate-scope.ts` and has its own test, following the same split as `check-baseline.ts` over `baseline.ts`.

## Key elements
- `files(...entries)`: local helper that turns `[name, lines]` pairs into `{file, lines}` objects.
- `describe('packIntoShards')` cases:
  - **Every file in exactly one shard**: the files named in the shards' comma-separated `mutate` strings include all inputs, and the shard `lines` sum to the input total.
  - **Explicit target**: `packIntoShards(input, 2500)` on 10×500 lines gives 2 shards, where the default would give more.
  - **Shard count from the target**: the count equals `Math.ceil(totalLines / TARGET_LINES_PER_SHARD)`, not a function of the file count.
  - **Lopsided input**: one 6000-line file plus twenty 50-line files. The max/min shard-lines ratio must be at most `6000 / 50`. This is the ceiling set by the unsplittable huge file, so it holds whatever `TARGET_LINES_PER_SHARD` is.
  - **No empty shard**: a single 10-line file gives shards whose `mutate` string is non-empty.
  - **Deterministic**: the same input produces an equal plan on repeated calls.

## Relationships
- Imports `TARGET_LINES_PER_SHARD` and `packIntoShards` from `scripts/mutation/sharding.ts`, the only code under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is not imported here. It is a sibling mutation-script test.

## Notes
- The shard shape consumed by the tests is `{ mutate: string (comma-joined files), lines: number }`.
- The tests derive expected counts from `TARGET_LINES_PER_SHARD` rather than hard-coding it, so they survive a change to that default.
- The "explicit target" test's comment mentions a 600 default giving 9 shards. That is a comment only, and the assertion does not depend on the constant.
- The lopsided-input test guards against one module (`account`) alone setting the wall clock for the whole matrix.
