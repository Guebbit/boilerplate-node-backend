---
source: tests/unit/scripts/mutation/local-policy.test.ts
source_sha256: a2a9d9d65ef009d05cfc590caacdeb00738591b174aa34f92316aeb52333a544
context_sha256: 5f9cc471c92dccd81834e9ec900853366865cd61ab3b3f86711383017725b4d7
generated_at: 2026-12-14T09:29:33.717954+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/local-policy.test.ts

## Purpose
Unit tests for `selectShards` in `scripts/mutation/local-policy.ts`, which decides which mutation-testing shards a sharded sweep runs next, resuming where previous evenings stopped. The tests cover pure input/output only. The CLI wrapper (`run-shards.ts`) is deliberately left thin and untested.

## Key elements
- `shards(...names)` — local helper that builds `Shard[]` from names alone, with `mutate: '<name>.ts'` and `lines: 100` as filler values the tests never read.
- `describe('selectShards')` — five cases, each calling `selectShards(shards, options)` and checking the `run` and `done` lists by shard name:
  - **Resume:** with `completed: ['a']`, only `b` and `c` are in `run`, and `a` is in `done`.
  - **`limit`:** `limit: 2` caps `run` to the first two shards (`a`, `b`), leaving the rest outstanding.
  - **`only`:** `only: ['c']` narrows `run` to `c`.
  - **`force`:** with `force: true`, already-completed shards are all re-run, and `done` is empty.
  - **`only` on a completed shard:** `run` is empty and `done` still lists `a`.

## Relationships
- Imports `selectShards` from `scripts/mutation/local-policy.ts`, the unit under test.
- Imports only the `Shard` type from `scripts/mutation/sharding.ts`, to build fixture data. It does not exercise any `sharding.ts` logic.

## Notes
- The option names in the test titles (`--limit`, `--only`, `--force`) map to the `limit`, `only` and `force` fields of the options object, alongside `completed` (names recorded by earlier runs).
- Input order is preserved in `run`.
