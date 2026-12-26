---
source: scripts/mutation/baseline.ts
source_sha256: 9490c4e3968a9f6cfeaa6740240ffb8580117c21c241bb0223bac6e1f4440f5a
context_sha256: b9f292407593ab64b9c79bce1b392d9a9f2257d99beb1109c1a212a795dc2c9c
generated_at: 2026-12-24T23:22:28.181674+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/baseline.ts

## Purpose
Implements the per-file mutation-score ratchet. Stryker's thresholds are global, so a strong file can hide a weak one. This module reads Stryker's JSON report, computes a score per file, and compares each score with the committed per-file baseline. A file that drops below its baseline is a regression. An improved file raises its baseline. A new file is recorded at whatever it first measures, including `0`. Nothing here lowers a baseline automatically.

## Key elements
- `REPORT_PATH` (`tmp/reports/mutation/mutation.json`): where Stryker's JSON reporter writes. This is a generated output path.
- `BASELINE_PATH` (`mutation-baseline.json`): where the ratchet is committed. It is the file the module reads and writes.
- `SCORE_TOLERANCE` (`1`): a measurement error bar, not slack. Whether a hanging mutant is recorded as a timeout or a survivor depends on machine load.
- Types:
  - `MutationBaseline`: `{ generatedAt, files }`.
  - `FileVerdict`: `'held' | 'improved' | 'regressed' | 'new' | 'removed'`.
  - `FileComparison`: a file's baseline, current score and verdict.
- `scoresFromReport(report)`: computes a percentage per file, rounded to two decimals.
  - `Killed` and `Timeout` count as killed.
  - `RuntimeError`, `CompileError` and `Ignored` are excluded from the denominator.
  - A file with no viable mutants scores `100`.
- `readReport()`: reads the single report at `REPORT_PATH` and throws if it is missing.
- `readReportsUnder(directory)`: recursively finds every `*mutation.json` under a directory and merges the scores. It is used for sharded sweeps, where shard file keys don't collide.
- `readBaseline()` / `writeBaseline()`: read the baseline, returning `undefined` if absent, or write it as 4-space indented JSON with a trailing newline.
- `compareToBaseline(current, baseline?)`: returns a sorted per-file verdict list.
  - `new`: no baseline entry.
  - `removed`: absent from the current run.
  - `regressed`: below the baseline by more than the tolerance.
  - `improved`: above the baseline.
  - `held`: otherwise.
- `compareMerged(current, baseline?)`: the same comparison without `removed` entries. For mid-sweep partial runs, a missing file means "not measured yet".
- `mergeIntoBaseline(current, baseline?)`: keeps all existing entries and updates only the files measured, taking `max(old, new)`. For merging sharded results.
- `missingFromReport(current, baseline?)`: lists baseline files absent from the report, sorted. It guards against recording a partial run.
- `nextBaseline(current, baseline?)`: builds `files` from `current`'s keys only, taking `max(old, new)`. Used for full-run `--update`.
- `formatRegressions(comparisons)`: builds a human-readable summary of regressed files, or an empty string if none. The rest of the file is not shown here.

## Relationships
The neighbor list gives no per-file detail, so only the following is inferred from the code and the neighbors' names:
- `check-baseline.ts`, `pull-report.ts`, `run-diff.ts` and `run-shards.ts` are the neighboring scripts that depend on this module, presumably as consumers of its report-reading, comparison and baseline functions.
- `tests/unit/scripts/mutation/baseline.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are the neighboring tests.

## Notes
- Baselines only ever move up. A regression keeps the old, higher value, so the file stays failing until it is genuinely fixed.
- `nextBaseline` rebuilds from the report's keys, so recording a partial run (such as `--mutate` on one file) would drop every other file. Use `missingFromReport` to guard against that. Mid-sweep merges should use `mergeIntoBaseline` and `compareMerged` instead.
- `removed` is reported rather than ignored, because a file silently leaving the `mutate` scope is how a weak file gets "fixed". It is not an error.
- The comments say there is a single ruler, report and baseline. The frontend has its own copy of the same shape.
- Paths are resolved against `process.cwd()`.
