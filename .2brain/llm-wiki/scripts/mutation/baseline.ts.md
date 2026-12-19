---
source: scripts/mutation/baseline.ts
generated_at: 2026-12-19T04:31:24.115038+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/baseline.ts

## Purpose
Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module records each file's score from a real run in a committed baseline JSON file. It then flags files that drop below their recorded score and raises baselines for files that improve. New files are recorded at whatever they first measure, including `0`. It never lowers a baseline on its own. Lowering one is a deliberate human decision made in a commit.

## Key elements
- `REPORT_PATH` (`tmp/reports/mutation/mutation.json`) and `BASELINE_PATH` (`mutation-baseline.json`): the Stryker JSON report location (written by `stryker.json`'s `jsonReporter`) and the committed baseline file location. Both are path constants resolved against `process.cwd()` at read/write time.
- `SCORE_TOLERANCE` (`1`): an error bar for the timeout/survivor race that depends on machine load. It is not meant as slack.
- Types: `MutationBaseline` (`generatedAt` plus `files` mapping path to score), `FileVerdict` (`held | improved | regressed | new | removed`) and `FileComparison`.
- `scoresFromReport(report)`: computes the per-file percentage, rounded to two decimals.
  - `Killed` and `Timeout` count as killed.
  - `RuntimeError`, `CompileError` and `Ignored` are dropped from the denominator.
  - A file with no viable mutants scores `100`.
- `readReport()`: reads the single report at `REPORT_PATH`. It throws if the report is missing.
- `readReportsUnder(dir)`: recursively finds every `*mutation.json` under a directory and merges the scores. It is used for sharded sweeps, where file keys don't collide.
- `readBaseline()` and `writeBaseline()`: read the baseline, returning `undefined` if absent, and write it as 4-space-indented JSON with a trailing newline.
- `compareToBaseline(current, baseline?)`: returns a sorted per-file verdict list.
  - `regressed` means `now < before - SCORE_TOLERANCE`.
  - `improved` means `now > before`.
  - `new` means the file has no baseline entry.
  - `removed` means the file is in the baseline but not in the run.
- `compareMerged(...)`: the same comparison with `removed` filtered out. It is for partial, mid-sweep merged runs.
- `mergeIntoBaseline(...)`: keeps all existing entries and updates only the measured files, using the max of the old and new score.
- `missingFromReport(...)`: lists baseline files absent from a run. It guards against recording a partial run.
- `nextBaseline(...)`: rebuilds `files` from the current run's keys only, taking `max(before, current)` for each file. A regression keeps the old, higher value.
- `formatRegressions(comparisons)`: builds a human-readable summary of regressed files, showing baseline and current scores. It returns `''` when nothing regressed. The rest of the file is not shown here.

## Relationships
Neighbor files are `check-baseline.ts`, `pull-report.ts`, `run-diff.ts` and `run-shards.ts`. They are linked to this module in the dependency graph, which suggests they use these helpers for reading, comparing and recording baselines. The shown source doesn't say which exports each one uses. Tests are in `tests/unit/scripts/mutation/baseline.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts`.

## Notes
- Use `nextBaseline` only for a full run, since a file missing from `current` is treated as having left scope. Use `mergeIntoBaseline` and `compareMerged` mid-sweep. `missingFromReport` stops a partial `--mutate` run from being recorded and wiping other files' baselines.
- `removed` files are reported rather than ignored, so a weak file can't be "fixed" by silently leaving the `mutate` scope.
- The file's header says the frontend has its own copy with the same shape.
- The header refers to a "per-file ratchet" section in the mutation-testing docs.
