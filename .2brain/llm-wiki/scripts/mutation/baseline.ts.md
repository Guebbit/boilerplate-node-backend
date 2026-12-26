---
source: scripts/mutation/baseline.ts
source_sha256: 9490c4e3968a9f6cfeaa6740240ffb8580117c21c241bb0223bac6e1f4440f5a
context_sha256: b9f292407593ab64b9c79bce1b392d9a9f2257d99beb1109c1a212a795dc2c9c
generated_at: 2026-12-24T23:33:14.140994+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/baseline.ts

## Purpose
Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module records each file's score from a real run in a committed baseline file. It fails files that drop below their recorded score and raises baselines for files that improve. New files are recorded at whatever they first measure, including `0`. It never lowers a baseline on its own. Lowering one is a human decision made in a commit.

## Key elements
- `REPORT_PATH` is where Stryker's JSON reporter writes its report (`tmp/reports/mutation/`).
- `BASELINE_PATH` is the committed ratchet file at the repository root.
- `SCORE_TOLERANCE` (`1`) is a measurement error bar, not slack. It absorbs the timeout-vs-survivor race that depends on machine load.
- Types:
  - `MutationBaseline` holds `generatedAt` and per-file `files` scores.
  - `FileVerdict` is `held | improved | regressed | new | removed`.
  - `FileComparison` holds the file, its baseline and current scores, and the verdict.
- `scoresFromReport(report)` turns a Stryker report into per-file percentages with two decimals.
  - `Killed` and `Timeout` count as killed.
  - `RuntimeError`, `CompileError` and `Ignored` are dropped from the denominator.
  - A file with no viable mutants scores 100.
- `readReport()` reads the single report at `REPORT_PATH` and throws if it is missing.
- `readReportsUnder(dir)` recursively finds every Stryker report named `mutation.json` under a directory and merges the scores. It is used for sharded sweeps, where file keys never collide.
- `readBaseline()` returns the baseline, or `undefined` if none exists. `writeBaseline()` writes indented JSON with a trailing newline.
- `compareToBaseline(current, baseline)` returns a sorted per-file verdict list.
  - A file is `regressed` only if it falls below `baseline - SCORE_TOLERANCE`.
  - `removed` is reported, not ignored.
- `compareMerged()` is `compareToBaseline` with `removed` entries filtered out. It is for partial, mid-sweep merges.
- `mergeIntoBaseline()` keeps all existing entries and only updates the files that were measured, using `max(before, score)`.
- `missingFromReport()` lists baseline files absent from a run. It guards against recording a partial run.
- `nextBaseline()` rebuilds `files` from the current report's keys, using `max(before, score)` and sorted keys. This is the "only moves up" rule.
- `formatRegressions()` builds a human-readable summary of regressed files, or an empty string if there are none. The rest of this function is not shown.

## Relationships
The neighbor list gives the dependency graph but not each file's imports, so these links are inferred from the exports and the descriptions in this file's comments.
- `check-baseline.ts`, `pull-report.ts`, `run-diff.ts` and `run-shards.ts` are related through the dependency graph. They are the likely consumers of the read, compare, merge and write helpers here.
- `readReportsUnder`, `compareMerged` and `mergeIntoBaseline` exist for the merge job that grades a sharded sweep, which is the territory of `run-shards.ts`.
- `tests/unit/scripts/mutation/baseline.test.ts` is the related unit test.

## Notes
- `compareToBaseline` plus `nextBaseline` is for a full run, where a missing file means it left the `mutate` scope. For a partial or mid-sweep run use `compareMerged` and `mergeIntoBaseline`. Otherwise baseline entries are dropped or flagged `removed` wrongly.
- Do not record a partial run (such as `--mutate` on one file) with `nextBaseline`. Check `missingFromReport` first.
- A regression keeps the old, higher baseline. The file stays failing until it is fixed rather than being re-baselined by the next `--update`.
- The frontend has its own copy of this module with the same shape.
- All paths are resolved against `process.cwd()`.
