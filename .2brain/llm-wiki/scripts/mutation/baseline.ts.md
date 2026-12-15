---
source: scripts/mutation/baseline.ts
generated_at: 2026-12-14T10:09:42.789194+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/baseline.ts

## Purpose
Implements the per-file mutation ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module records each file's mutation score from a real run in a committed baseline JSON file, then compares later runs against it. A file that drops below its recorded score is a regression. An improved file has its baseline raised. A new file is recorded at whatever it first measures, including `0`. Nothing here lowers a baseline automatically.

## Key elements
- `REPORT_PATH` and `BASELINE_PATH`: the location of the Stryker JSON report and the committed ratchet file, both resolved relative to the working directory.
- `SCORE_TOLERANCE` (`1`): a measurement error bar, not slack. Whether a hanging mutant is recorded as a timeout or a survivor depends on machine load.
- Types: `MutationBaseline` (`generatedAt` plus per-file percentage), `FileVerdict` (`held | improved | regressed | new | removed`), `FileComparison`.
- `scoresFromReport(report)`: converts a Stryker report into a per-file score, as a percentage rounded to two decimals.
  - `Killed` and `Timeout` count as killed.
  - `RuntimeError`, `CompileError` and `Ignored` are excluded from the denominator.
  - A file with no viable mutants scores `100`.
- `readReport()`: reads the single report at `REPORT_PATH` and throws a descriptive error if it is missing.
- `readReportsUnder(directory)`: recursively finds every report named `mutation.json` under a directory and merges the scores. It is used for sharded sweeps, where each shard uploads its own report.
- `readBaseline()`: returns the committed baseline, or `undefined` if none exists.
- `writeBaseline(baseline)`: writes 4-space-indented JSON with a trailing newline.
- `compareToBaseline(current, baseline?)`: returns a sorted `FileComparison[]` over the union of files.
  - `new`: the file is not in the baseline.
  - `removed`: the file is in the baseline but not in the run.
  - `regressed`: the score is below baseline minus `SCORE_TOLERANCE`.
  - `improved`: the score is above baseline.
  - `held`: everything else.
- `compareMerged(current, baseline?)`: same as `compareToBaseline`, but drops `removed` verdicts. Mid-sweep, a missing file means "not measured yet", not "left the scope".
- `mergeIntoBaseline(current, baseline?)`: keeps every existing entry and updates only the files that were measured, using the max of old and new scores. Use it after a partial or merged run.
- `missingFromReport(current, baseline?)`: lists baseline files absent from the run, sorted. It guards against recording a partial run.
- `nextBaseline(current, baseline?)`: builds the baseline from the keys of `current` only, with scores never moving down (max of old and new). Use it after a full run.
- `formatRegressions(comparisons)`: builds a human-readable summary of regressed files showing baseline and current percentages. It returns an empty string when nothing regressed. The rest of this function is not visible in the provided source.

## Relationships
The neighbor scripts are `check-baseline.ts`, `pull-report.ts`, `run-diff.ts` and `run-shards.ts`. They sit beside this module in the dependency graph, which makes it the shared source of the report and baseline I/O, comparison, and update logic. `tests/unit/scripts/mutation/baseline.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are the related tests. The visible source does not show which functions each neighbor calls.

## Notes
- `nextBaseline` is only safe after a full run, because it rebuilds from the report's keys and would drop every unmeasured file. Use `missingFromReport` to detect a partial report, and use `mergeIntoBaseline` for partial or merged sweeps.
- A regression keeps the old, higher baseline, so the file stays failing until it is genuinely fixed.
- A `removed` file is reported but is not an error, so that a weak file cannot silently leave the `mutate` scope unnoticed.
- The header says the frontend keeps its own copy with the same shape, and that `stryker.json` is the only config.
- All file paths are resolved against `process.cwd()`.
