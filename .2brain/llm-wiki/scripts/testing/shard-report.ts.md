---
source: scripts/testing/shard-report.ts
source_sha256: 897c3bb93e883d08b3018430d6e7e1d1ee623f9fda836d6d972ff7edb8b3b22c
context_sha256: d5877ebf26650416fbeb75ef55063612f645b7ff427bf13b3847e2347ccd49d2
generated_at: 2026-12-29T05:57:02.068067+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/shard-report.ts

## Purpose
Classifies how each jest shard ended and builds the final exit code and last log line for a `run-suite.ts` run. It lives in its own file because the runner executes on import, so a test could not load it from there. It is documented in `docs/build/weak-machines.md#when-a-shard-fails`.

## Key elements
- `ShardOutcome`: the union `'passed' | 'failed' | 'crashed' | 'interrupted'`.
  - `failed` is jest exit 1, usually a red test.
  - `crashed` means some of the shard's files may never have run.
  - `interrupted` (Ctrl-C) ends the whole run.
- `ShardResult`: `{ shard, outcome }`, where `shard` is jest's `--shard=k/total` number.
- `shardOutcome(code, signal)`: maps a jest child's `close` arguments to a `ShardOutcome`.
  - SIGINT, SIGTERM, or exit codes 130 or 143 give `interrupted`.
  - Code 0 gives `passed`, and code 1 gives `failed`.
  - Anything else gives `crashed`. The source names 134 (out of heap) and SIGKILL (the out-of-memory killer) as examples.
- `runReport(suiteName, total, results, slice?)`: returns `{ exitCode, line }`. All lines are prefixed `[test] <suiteName>:`.
  - **Empty slice:** if `slice` is given and `results` is empty, it returns exit 0 with a "no shard for slice i/n, the layer has only N" line.
  - **Interrupted:** it returns exit 130 and a line naming the interrupted shard (`INTERRUPTED at shard k/total`). The line also lists any shards that failed before it.
  - **All passed:** it returns exit 0 and "N of total shard(s) passed".
  - **Failures:** it returns exit 1 and "FAILED: …" with the bad shard numbers. Crashed shards are tagged `(crashed, incomplete)`. When `results.length < total`, the line adds "in this slice of total".

## Relationships
- `scripts/testing/run-suite.ts` is the runner this logic was split out of. Per the module doc, it consumes these outcomes and the final line.
- `tests/unit/scripts/testing/shard-report.test.ts` is the unit test for this module. It is the reason for the split.
- `tests/unit/scripts/mutation/ci/merge.test.ts` is a graph neighbor. Nothing in this file shows how the two interact.

## Notes
- Interruption takes precedence over failures: any interrupted shard gives exit 130, even if other shards failed.
- Only the first interrupted result is reported.
- The `JEST_SHARD` slice is described in the doc comments. `total` can exceed `results.length` in a slice, and a layer with fewer shards than slices leaves some slices empty. An empty slice is a success (exit 0).
