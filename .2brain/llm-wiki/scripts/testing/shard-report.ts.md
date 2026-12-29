---
source: scripts/testing/shard-report.ts
source_sha256: 897c3bb93e883d08b3018430d6e7e1d1ee623f9fda836d6d972ff7edb8b3b22c
context_sha256: d5877ebf26650416fbeb75ef55063612f645b7ff427bf13b3847e2347ccd49d2
generated_at: 2026-12-29T05:09:59.757921+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/shard-report.ts

## Purpose
Classifies how each jest shard ended and builds the final exit code and last log line for a test run. It lives in its own file because `run-suite.ts` executes on import, so tests could not load the logic from there. See `docs/build/weak-machines.md#when-a-shard-fails`.

## Key elements
- `ShardOutcome`: the union `'passed' | 'failed' | 'crashed' | 'interrupted'`.
  - `failed` is jest's exit 1, mostly a red test.
  - `crashed` means some of the shard's files may never have run.
  - `interrupted` (Ctrl-C) ends the whole run.
- `ShardResult`: `{ shard, outcome }`, where `shard` is jest's `--shard=k/total` number.
- `shardOutcome(code, signal)`: maps a jest child's `close` arguments to a `ShardOutcome`.
  - SIGINT, SIGTERM, or exit codes 130 and 143 give `interrupted`.
  - Code 0 gives `passed`, and code 1 gives `failed`.
  - Anything else gives `crashed`. The code comments cite 134 (out of heap) and SIGKILL (the out-of-memory killer) as examples.
- `runReport(suiteName, total, results, slice?)`: returns `{ exitCode, line }`. The line starts with `[test] <suiteName>:`.
  - **Empty slice:** if a `JEST_SHARD` `slice` is given and `results` is empty, it returns exit 0 and a "no shard for slice" line.
  - **Interrupted:** if any shard was interrupted, it returns exit 130. The line names the interrupted shard and lists any shards that failed before it.
  - **All passed:** it returns exit 0 and "N of total shard(s) passed".
  - **Failures:** otherwise it returns exit 1 and lists the failed shards. Crashed shards are marked "(crashed, incomplete)". When `results.length < total`, the line adds "in this slice of N".

## Relationships
- `scripts/testing/run-suite.ts` is the runner whose shard results this module interprets. The header says the module covers what the runner makes of each shard's ending and the run's last line.
- `tests/unit/scripts/testing/shard-report.test.ts` is the unit test for these functions.
- `tests/unit/scripts/mutation/ci/merge.test.ts` is a graph neighbor. Nothing in this file shows how the two interact.

## Notes
- Interruption takes precedence over failures. The exit code is 130 even if other shards failed.
- Only `failed` and `crashed` shards count as bad. An interrupted shard is reported separately.
- `total` can exceed `results.length` in a `JEST_SHARD` slice. A layer with fewer shards than slices leaves some slices empty.
