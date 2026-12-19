---
source: tests/unit/scripts/mutation/baseline.test.ts
generated_at: 2026-12-19T04:48:54.317168+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/baseline.test.ts

## Purpose
Unit tests for `scripts/mutation/baseline.ts`, the per-file mutation-score ratchet used as a gate. The tests pin its central asymmetry: improvements move the baseline up, regressions never move it down. They run against synthetic Stryker-shaped reports, so no real mutation run is needed.

## Key elements
- **Fixture helpers**: `report(...[file, statuses])` builds a Stryker-style report. `scores(...)` builds per-file score maps. `baselineOf(...)` builds a `MutationBaseline` with a fixed `generatedAt`. All three take tuples, because file-path object keys trip the naming-convention lint rule. The constants `FILE`, `OTHER`, `NEWCOMER` and `GONE` are the shared paths.
- **`scoresFromReport` tests**:
  - Score is killed mutants as a percentage of viable ones.
  - `Timeout` counts as killed.
  - Non-viable statuses (`CompileError`, `RuntimeError`, `Ignored`) are excluded from the denominator.
  - A file with no viable mutants scores 100.
  - An all-survived file scores 0 and is kept in the output.
  - Files are scored independently.
- **`compareToBaseline` tests**:
  - Verdicts are `regressed`, `improved`, `held`, `new` and `removed`.
  - A drop within `SCORE_TOLERANCE` is not a regression.
  - With no baseline, every file is `new`.
- **`nextBaseline` tests (the ratchet)**:
  - Improvements are recorded.
  - A regressed file keeps its higher value.
  - New files are recorded, including at 0.
  - Files no longer mutated are dropped.
  - Repeated runs are monotonic.
  - `generatedAt` is a valid date.
- **`formatRegressions` tests**:
  - Returns `''` when nothing regressed.
  - The message names the file and both scores, formatted to two decimals.
  - It points to `tmp/reports/mutation/index.html` and mentions `mutation:check`.
- **`compareMerged` tests**: grades a partial (sharded-sweep) run. Baseline files that were not measured are not reported, so none is marked `removed`. Regressions and new files are still detected.
- **`mergeIntoBaseline` tests**: files outside the round are left untouched. Regressions keep the higher value. New files are added. `generatedAt` is stamped.
- **`readReportsUnder` test**: uses a temp directory. It finds every Stryker report file (`mutation.json`) under shard subdirectories and merges them into one score map.
- **`missingFromReport` tests**: a "partial-run guard" `describe` block. The visible content only introduces it, with a comment about single-file `stryker run --mutate` reports.

## Relationships
- Imports from `scripts/mutation/baseline.ts`: `SCORE_TOLERANCE`, `compareToBaseline`, `compareMerged`, `missingFromReport`, `formatRegressions`, `mergeIntoBaseline`, `nextBaseline`, `readReportsUnder`, `scoresFromReport`, and the `MutationBaseline` type. That module is the only code under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a sibling test in the same mutation-tooling area. This file has no direct code dependency on it.

## Notes
- `compareToBaseline` (behind a full run) is the only function allowed to report a file as `removed`. `compareMerged` and `mergeIntoBaseline` treat unmeasured files as "not yet", not "gone".
- `SCORE_TOLERANCE` is a measurement error bar for the timeout/survivor race, not slack. Without it the gate would fail on machine load.
- The test "KEEPS the higher value when a file regressed" is called the most important case in the file. Without it, `--update` could launder regressions.
