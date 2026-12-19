---
source: scripts/mutation/baseline.ts
generated_at: 2026-12-19T06:05:24.144066+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/baseline.ts

## Purpose
Implements the per-file mutation ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module records each file's mutation score from a real run and compares later runs against it. A file that drops below its baseline fails. A file that improves has its baseline raised. A new file is recorded at whatever it first scores, including `0`. Nothing in this module lowers a baseline automatically.

## Key elements
- `REPORT_PATH` (`tmp/reports/mutation/mutation.json`): where Stryker's JSON reporter writes its report.
- `BASELINE_PATH` (`mutation-baseline.json`): the committed baseline.
- `SCORE_TOLERANCE` (`1`): a small error bar for the timeout/survivor race that depends on machine load. It is not meant as slack for real weakening.
- `MutationBaseline`, `FileComparison` and `FileVerdict`: the types. A verdict is one of `held`, `improved`, `regressed`, `new` or `removed`.
- `scoresFromReport(report)`: computes a per-file percentage rounded to two decimals.
  - `Killed` and `Timeout` count as killed.
  - `RuntimeError`, `CompileError` and `Ignored` are excluded from the denominator.
  - A file with no viable mutants scores 100.
- `readReport()`: reads the single report at `REPORT_PATH` and throws if it is missing.
- `readReportsUnder(directory)`: recursively finds every report whose name ends in `mutation.json` under a directory and merges their scores. It is used for sharded sweeps, where shards partition the scope so keys don't collide.
- `readBaseline()` / `writeBaseline()`: read the baseline, or return `undefined` if absent, and write it as 4-space-indented JSON with a trailing newline.
- `compareToBaseline(current, baseline?)`: produces a sorted `FileComparison[]` over the union of files. It marks a file `regressed` only when `now < before - SCORE_TOLERANCE`.
- `compareMerged(...)`: the same comparison with `removed` entries filtered out. This is for partial, mid-sweep runs.
- `mergeIntoBaseline(current, baseline?)`: keeps every existing entry and only updates the files that were measured, taking the max of old and new scores.
- `missingFromReport(current, baseline?)`: lists baseline files absent from a report, sorted. It guards against recording a partial run.
- `nextBaseline(current, baseline?)`: rebuilds `files` from `current`'s keys only, taking the max of old and new scores, so scores only move up. It also sets `generatedAt`.
- `formatRegressions(comparisons)`: builds a human-readable summary of regressed files, or an empty string if none regressed. The rest of its implementation is not shown in the provided content.

## Relationships
The neighbor files are the other pieces of the mutation tooling and its tests. Their own contents are not shown here, so how each uses this module is not documented in this page.
- `check-baseline.ts`, `pull-report.ts`, `run-diff.ts` and `run-shards.ts` are scripts in the same `scripts/mutation` directory.
- `tests/unit/scripts/mutation/baseline.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are unit tests that exercise it.

## Notes
- Use `nextBaseline` only with a report that covers the whole scope. It drops baseline files missing from `current`, so check `missingFromReport` before recording. A partial run, such as `--mutate` on one file, would otherwise erase the ratchet's memory.
- `mergeIntoBaseline` is the safe choice for mid-sweep merges, because it keeps unmeasured entries.
- `removed` is reported deliberately. A file silently leaving the `mutate` scope would otherwise be a way to "fix" a weak file.
- A regression keeps the old, higher baseline, so the file keeps failing until it is genuinely fixed.
- The frontend keeps its own copy of this ratchet with the same shape.
