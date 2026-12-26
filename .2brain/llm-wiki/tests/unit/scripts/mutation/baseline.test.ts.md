---
source: tests/unit/scripts/mutation/baseline.test.ts
source_sha256: ac57cd9f2af6689da132cdf17eb28614c207b4f091d2d522a34081dc2a782769
context_sha256: 6ea5b75deeef46604c4d2b84e94f0f9a0892de240be9672964aabe5f084f46ee
generated_at: 2026-12-24T23:43:48.536147+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/baseline.test.ts

## Purpose
Unit tests for `scripts/mutation/baseline.ts`, the per-file mutation-score ratchet used as a gate. The tests pin its central asymmetry: improvements move the baseline up, regressions never move it down. They run against synthetic Stryker-shaped reports and temp directories, so no real mutation run is needed.

## Key elements
- **Fixture helpers**
  - `report(...[file, statuses])` builds a Stryker-shaped report.
  - `scores(...)` builds a per-file score map.
  - `baselineOf(...)` builds a `MutationBaseline` with a fixed `generatedAt`.
  - Fixtures use tuples instead of object literals because file-path keys would trip the naming-convention lint rule.
  - Shared path constants: `FILE`, `OTHER`, `NEWCOMER` (in the run but not the baseline) and `GONE` (in the baseline but not the run).
- **`scoresFromReport` tests**
  - The score is killed mutants as a percentage of viable mutants.
  - `Timeout` counts as killed.
  - Non-viable statuses (`CompileError`, `RuntimeError`, `Ignored`) are excluded from the denominator.
  - A file with no viable mutants scores 100.
  - An all-survived file scores 0 and is not omitted.
  - Each file is scored independently.
- **`compareToBaseline` tests**
  - Verdicts are `regressed`, `improved`, `held`, `new` and `removed`.
  - A drop of up to `SCORE_TOLERANCE` is not a regression.
  - With no baseline, every file is `new`.
- **`nextBaseline` tests (the ratchet)**
  - Improvements are recorded.
  - A regressed file keeps its higher baseline value. The file calls this its most important case.
  - New files are recorded at their first score, including 0.
  - Files no longer mutated are dropped.
  - The result is monotonic across repeated runs.
  - `generatedAt` is a parseable timestamp.
- **`formatRegressions` tests**
  - It returns `''` when nothing regressed.
  - Otherwise the message names the file and both scores, formatted like `90.00`.
  - It points to `tmp/reports/mutation/index.html` and mentions `mutation:check`.
- **`compareMerged` tests**
  - It grades a partial (sharded-sweep) run.
  - Baseline files the round did not measure are not reported, so none is reported as `removed`.
  - Regressions and `new` files among the measured ones are still detected.
- **`mergeIntoBaseline` tests**
  - Files outside the current round are left untouched.
  - A regressed file keeps its higher value.
  - New files are added.
  - `generatedAt` is stamped.
- **`readReportsUnder` test**
  - It finds every Stryker report file (named `mutation.json`) anywhere under a directory, using a temp dir created in `beforeEach` and removed in `afterEach`. In the test these are written into per-shard subdirectories.
  - It merges the shard reports into one score map.
- **`missingFromReport` tests** — the "partial-run guard" block. The visible portion only shows its introductory comment: a single-file `stryker run --mutate` report must not be recorded as the whole baseline.

## Relationships
- Imports `SCORE_TOLERANCE`, `compareToBaseline`, `compareMerged`, `missingFromReport`, `formatRegressions`, `mergeIntoBaseline`, `nextBaseline`, `readReportsUnder`, `scoresFromReport` and the `MutationBaseline` type from `scripts/mutation/baseline.ts`. That module is the only code under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a sibling test in the same mutation tooling area. This file shows no direct interaction with it.

## Notes
- `compareToBaseline` is the only function that may report `removed`. It is meant to run behind a full run, while `compareMerged` is for partial rounds.
- The tolerance is described as a measurement error bar for the timeout/survivor race, not slack. Without it the gate would fail on machine load.
- Timeouts count as killed, following Stryker's convention, so scores don't depend on machine load.
