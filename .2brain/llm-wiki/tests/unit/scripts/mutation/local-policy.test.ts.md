---
source: tests/unit/scripts/mutation/local-policy.test.ts
source_sha256: a2a9d9d65ef009d05cfc590caacdeb00738591b174aa34f92316aeb52333a544
context_sha256: 5f9cc471c92dccd81834e9ec900853366865cd61ab3b3f86711383017725b4d7
generated_at: 2026-12-14T14:14:56.100562+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/local-policy.test.ts

## Purpose
Unit tests for `selectShards` from `scripts/mutation/local-policy.ts`, which decides which mutation-testing shards a sharded sweep should run, so it can resume where a previous evening stopped. The tests treat the function as pure input/output. The CLI wrapper that calls it (`run-shards.ts`) is deliberately left untested.

## Key elements
- `shards(...names)` — local helper that builds `Shard[]` from names alone. It sets `mutate` to `${name}.ts` and `lines` to `100`, and the tests never read either field.
- `describe('selectShards')` — five cases, each calling `selectShards(shards, options)` and checking the returned `run` and `done` lists:
  - **Resume:** with `completed: ['a']`, only the unrecorded shards (`b`, `c`) are in `run`, and `a` is in `done`.
  - **`limit`:** `limit: 2` caps `run` at the first two shards (`a`, `b`), leaving the rest outstanding.
  - **`only`:** `only: ['c']` narrows `run` to `c`.
  - **`force`:** `force: true` re-runs shards already recorded as completed, and `done` is empty.
  - **`only` on a recorded shard:** `only: ['a']` where `a` is already completed gives an empty `run`, and `a` stays in `done`.

## Relationships
- Imports `selectShards` from `scripts/mutation/local-policy.ts`, the unit under test.
- Imports the `Shard` type from `scripts/mutation/sharding.ts`, only to type the test fixtures.

## Notes
- The options seen in the tests are `completed`, `limit`, `only` and `force`. The `limit`, `only` and `force` options correspond to the `--limit`, `--only` and `--force` CLI flags named in the test titles.
- The tests check order: `run` keeps the original shard order.
- The tests don't cover combinations of options, such as `limit` together with `only`.
