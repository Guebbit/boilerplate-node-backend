---
source: scripts/mutation/baseline.ts
generated_at: 2026-12-14T07:20:24.795912+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/baseline.ts

## Purpose
Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module reads Stryker's JSON report, computes a score for each file, and compares those scores with a committed baseline file. A file that drops below its baseline is a regression. A file that improves has its baseline raised. A new file is recorded at whatever it first scores, including `0`. Nothing in this module lowers a baseline on its own.

## Key elements
- `REPORT_PATH` (`tmp/reports/mutation/mutation.json`) and `BASELINE_PATH` (`mutation-baseline.json`): the report and baseline locations, relative to the working directory. Both are path constants in this file.
- `SCORE_TOLERANCE` (`1`): an error bar for the timeout/survivor race that depends on machine load. It is not slack for real weakening.
- Types: `MutationBaseline` (`generatedAt` plus per-file scores), `FileVerdict` (`held | improved | regressed | new | removed`), and `FileComparison`.
- `scoresFromReport(report)`: turns a Stryker report into a percentage per file, rounded to two decimals.
  - `Killed` and `Timeout` count as killed.
  - `RuntimeError`, `CompileError` and `Ignored` are left out of the denominator.
  - A file with no viable mutants scores `100`.
- `readReport()`: reads the single report at `REPORT_PATH` and throws if it is missing.
- `readReportsUnder(dir)`: walks a directory tree, finds every `*mutation.json` and merges the scores. It is used for sharded sweeps, where each shard uploads its own report.
- `readBaseline()`: returns the committed baseline, or `undefined` if none exists.
- `writeBaseline()`: writes the baseline as 4-space-indented JSON with a trailing newline.
- `compareToBaseline(current, baseline)`: gives a sorted per-file verdict.
  - `regressed` means `now < before - SCORE_TOLERANCE`.
  - `improved` means `now > before`.
  - `new` and `removed` cover a file that is absent from one side.
- `compareMerged(current, baseline)`: the same as `compareToBaseline` but drops `removed` verdicts, for partial sweep runs.
- `nextBaseline(current, baseline)`: builds the baseline for a full run. Its keys come from `current` alone, and each score is `max(old, new)`.
- `mergeIntoBaseline(current, baseline)`: the merge-job counterpart. It keeps every existing entry and applies `max` only to the files that were measured.
- `missingFromReport(current, baseline)`: lists the baseline files that are absent from the report. It guards against recording a partial run.
- `formatRegressions(comparisons)`: a human-readable summary of regressed files, showing baseline and current score. It returns an empty string when nothing regressed. The rest of the file is not shown here.

## Relationships
The neighbor files are listed as related through the dependency graph. The visible content of this file does not show how each one uses it. Judging by their names and by this file's exports:
- `check-baseline.ts`, `pull-report.ts`, `run-diff.ts` and `run-shards.ts` are likely consumers of its read, compare, merge and format functions.
- `tests/unit/scripts/mutation/baseline.test.ts` is the unit test related to it.

## Notes
- The header points to a "per-file ratchet" section of a mutation-testing doc for the design rationale.
- Use `nextBaseline` only for a full-scope run. A missing file is read as having left the mutate scope, so a partial run would drop every other file from the baseline. Guard with `missingFromReport` before recording.
- After a sharded or partial run, use `compareMerged` and `mergeIntoBaseline`. For them, a missing file means "not measured yet".
- Lowering a baseline is a manual, committed decision. A regressing file keeps its old higher value, so it keeps failing until it is fixed.
- A `removed` file is reported but is not an error. Reporting it keeps a weak file from being "fixed" by silently leaving scope.
- A file whose mutants are all non-viable scores `100`, not `0`, to avoid a permanent false alarm.
- `stryker.json` is the only config. There is no per-config selection of ruler, report or baseline. The frontend keeps its own copy with the same shape.
