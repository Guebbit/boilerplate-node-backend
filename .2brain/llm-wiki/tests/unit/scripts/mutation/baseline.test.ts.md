---
source: tests/unit/scripts/mutation/baseline.test.ts
generated_at: 2026-12-14T09:28:28.076642+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/baseline.test.ts

## Purpose
Unit tests for `scripts/mutation/baseline.ts`, the per-file mutation-score ratchet used as a gate. The tests pin the core asymmetry: improvements move the baseline up, regressions never move it down. They run against synthetic Stryker-shaped reports (and temp directories), so no real mutation run is needed.

## Key elements
- **Fixture helpers**: `report(...[file, statuses])` builds a Stryker-style report; `scores(...)` builds a file→score record; `baselineOf(...)` builds a `MutationBaseline` with a fixed `generatedAt`. Tuples are used instead of object literals so path keys don't trip the naming-convention lint rule. Constants `FILE`, `OTHER`, `NEWCOMER` and `GONE` name the paths used throughout.
- **`scoresFromReport`**:
  - Score is killed as a percentage of viable mutants.
  - `Timeout` counts as killed.
  - Non-viable statuses (`CompileError`, `RuntimeError`, `Ignored`) are excluded from the denominator.
  - A file with no viable mutants scores 100.
  - An all-survived file scores 0 and is kept in the output.
  - Files are scored independently.
- **`compareToBaseline`**: yields verdicts `regressed`, `improved`, `held`, `new` and `removed`.
  - A drop within `SCORE_TOLERANCE` is not a regression.
  - With no baseline, every file is `new`.
  - A file that left scope is reported as `removed` instead of being ignored.
- **`nextBaseline` (the ratchet)**:
  - Records improvements and new files, including a new file at 0.
  - Keeps the higher value on regression.
  - Drops files no longer mutated.
  - Is monotonic across repeated runs.
  - Stamps a parseable `generatedAt`.
- **`formatRegressions`**: returns `''` when nothing regressed. Otherwise the message names the file and both scores (`90.00`, `40.00`) and points to `tmp/reports/mutation/index.html` and `mutation:check`.
- **`compareMerged`**: grades a partial (sharded-sweep) run. Baseline files not measured this round are not reported, so nothing is called `removed`. It still flags regressions and `new` files.
- **`mergeIntoBaseline`**: the ratchet for partial runs. Files outside the round are left untouched, regressions keep the higher value, new files are recorded, and `generatedAt` is stamped.
- **`readReportsUnder`**: uses a temp directory. It merges every Stryker report file named `mutation.json` found anywhere under the directory, for example `shard-00/mutation` and `shard-01/mutation`. These are test-generated shard artifacts, not files in the repository.
- **`missingFromReport`**: the partial-run guard. Its tests are cut off in the visible source. The comment above them explains that a single-file `stryker run --mutate` report contains only that file, so recording it would rebuild the baseline from those keys alone and drop everything else.

## Relationships
- Tests `scripts/mutation/baseline.ts`. It imports `SCORE_TOLERANCE`, `compareToBaseline`, `compareMerged`, `missingFromReport`, `formatRegressions`, `mergeIntoBaseline`, `nextBaseline`, `readReportsUnder`, `scoresFromReport` and the `MutationBaseline` type.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. The visible content shows no direct interaction between the two files.

## Notes
- `readReportsUnder` tests create a temp directory in `beforeEach` and remove it in `afterEach`.
- Several comments give the rationale for a behaviour, not just the behaviour. The tolerance is a measurement error bar for the timeout/survivor race, not slack. Timeouts count as killed so the score doesn't depend on machine load.
- `nextBaseline` is the strict full-run ratchet, where a missing file means `removed`. `mergeIntoBaseline` and `compareMerged` are the partial-run counterparts, where a missing file means "not yet measured".
