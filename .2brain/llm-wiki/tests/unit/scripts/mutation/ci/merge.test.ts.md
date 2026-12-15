---
source: tests/unit/scripts/mutation/ci/merge.test.ts
source_sha256: 85ad82cec925229c11af3262dcc3caf4bf1f8998cd7c92a1fd74abefe5ba8d16
context_sha256: 67f855314c6efbae1f7c998c0bdb2b9faeeddf8f388510a12b6e48523f9fe4fb
generated_at: 2026-12-14T14:14:20.664912+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/merge.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/merge.ts`, which folds the Stryker shard reports of a GitHub mutation-testing sweep into a single report. Fixtures are small hand-built Stryker reports shaped like real ones: a sliced file's report contains every mutant, with the other slices' mutants marked `Ignored` using the slice ignorer's reason.

## Key elements
- **Fixture helpers**
  - `FILE` / `SCOPE` – a single 40-line fixture file (a placeholder path, not a real repository file).
  - `slice(from, to)` – a slice `Unit` of that file.
  - `shard(name, ...units)` – a `CiShard` running the given units.
  - `mutant(...)` – builds a mutant. When its status is `Ignored`, it carries `SLICE_IGNORE_REASON`.
  - `report(...)` – builds a `StrykerReport` with one test file.
  - `halves()` – two `ShardReport`s, split at line 20. Both number their tests `'0'` for different tests.
  - `reportOf`, `mutantsOf` and `testName` – helpers for the `overlayReport` tests.
- **`incompleteFiles`** tests
  - A file counts as covered when a whole unit covers it, or when slices cover it in any order.
  - A gap, or no shard at all, flags the file.
- **`mergeReports`** tests
  - Each mutant comes from the slice that ran it, once.
  - When two shards both ran an edge node, the first result wins.
  - Test ids that two reports numbered the same are re-keyed so each `coveredBy` still resolves.
  - A file with an unfinished part is left out of `files` and listed in `incomplete`.
  - A file whose mutants every slice skipped is left out as incomplete, even if the plan says it finished.
  - The first shard's `config` is dropped from the merged report.
- **`overlayReport`** tests
  - Files the partial run measured come from it, and all other files come from the whole report.
  - Each mutant keeps pointing at its own test when both reports numbered a test `0`.
  - Every mutant gets a unique id, though both reports started counting at 0.
- **`renderHtml`** tests
  - The report is swapped into the `app.report = …` line of Stryker's HTML template.
  - It is escaped like Stryker does: `</script>` becomes `<"+"/script>`.
  - A template without `app.report` throws.
- **`tally` / `formatSummary`** tests
  - The score treats timeouts as killed and leaves `Ignored` out, so 1 killed, 1 timeout, 1 survived and 1 no-coverage gives 50.
  - The summary lists files that could not be measured.

## Relationships
- Tests `scripts/mutation/ci/merge.ts`, importing `formatSummary`, `incompleteFiles`, `mergeReports`, `overlayReport`, `renderHtml`, `tally`, and the `ShardReport` and `StrykerReport` types.
- Imports `SLICE_IGNORE_REASON` from `scripts/mutation/ci/slice-ignorer.ts` to build slice-ignored mutants.
- Imports the `CiShard`, `ScopeFile` and `Unit` types from `scripts/mutation/ci/waves.ts` to model shards and slices. The sibling `waves.test.ts` covers that module.

## Notes
- Stryker numbers tests per run, so test ids collide across shards. Several tests exist to guard against this.
- Fixture mutants and test sources are minimal: `source` is `'…'` and the config is a placeholder.
