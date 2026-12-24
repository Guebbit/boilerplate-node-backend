---
source: tests/unit/scripts/mutation/ci/merge.test.ts
source_sha256: 85ad82cec925229c11af3262dcc3caf4bf1f8998cd7c92a1fd74abefe5ba8d16
context_sha256: 67f855314c6efbae1f7c998c0bdb2b9faeeddf8f388510a12b6e48523f9fe4fb
generated_at: 2026-12-24T04:39:22.998197+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/merge.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/merge.ts`, which folds the Stryker reports from a GitHub mutation-testing sweep's shards into one report. The tests use small hand-built Stryker reports shaped like real ones. In a sliced file's report, every mutant is present, and the mutants from other slices are marked `Ignored` with the slice ignorer's reason.

## Key elements
- **Fixtures**
  - `FILE` and `SCOPE`: a single fixture file (a 40-line file with 30 counted lines), used by every test.
  - `slice(from, to)`: a `Unit` covering part of that file.
  - `shard(name, ...units)`: a `CiShard` that runs the given units.
  - `mutant(id, line, status, coveredBy)`: a mutant. Status `Ignored` gets `SLICE_IGNORE_REASON` as its `statusReason`.
  - `report(mutants, tests)`: a `StrykerReport` with a `config.mutate` entry and one fixture test file.
  - `halves()`: two `ShardReport`s that split the file at line 20. Both number their tests from `'0'`, but the tests are different.
  - `reportOf`, `mutantsOf` and `testName`: helpers for the multi-file `overlayReport` cases.
- **`incompleteFiles`**: a file counts as complete if it is covered by its whole unit, or by slices in any order. A gap, or a file no shard touched, is flagged.
- **`mergeReports`**
  - Takes each mutant from the slice that actually ran it, once.
  - Keeps the first result when two neighbouring slices both ran an edge mutant.
  - Re-keys test ids that two reports numbered the same, so each mutant's `coveredBy` stays distinct.
  - Leaves out incompletely covered files, instead of scoring a subset.
  - Leaves out a file whose mutant every slice skipped, even when the plan says the shard finished.
  - Drops the first shard's `config`.
- **`overlayReport(whole, partial)`**: takes the files the partial run measured from the partial report, and every other file from the whole report. It keeps each mutant pointing at its own test, and gives every mutant a unique id.
- **`renderHtml`**: swaps the report JSON into Stryker's HTML template at the `app.report = …` line. It escapes `</script>` as `<"+"/script>`, and throws if the `app.report` line is missing.
- **`tally` and `formatSummary`**
  - `tally`: scores like the ratchet, counting `Timeout` as killed and leaving `Ignored` out. The fixture gives a score of 50.
  - `formatSummary`: lists the files that could not be measured, with the message "No finished shard produced a score".

## Relationships
- Tests `scripts/mutation/ci/merge.ts`, which exports `mergeReports`, `overlayReport`, `incompleteFiles`, `renderHtml`, `tally`, `formatSummary`, `ShardReport` and `StrykerReport`.
- Imports `SLICE_IGNORE_REASON` from `scripts/mutation/ci/slice-ignorer.ts`, so the fixtures mark slice-ignored mutants the way the real ignorer does.
- Imports the `CiShard`, `ScopeFile` and `Unit` types from `scripts/mutation/ci/waves.ts`, which define shards, scope files and sliced units.
- No direct imports of `cli.ts`, `run-suite.ts` or `waves.test.ts` appear in the file. They are graph neighbors only. `waves.test.ts` is the sibling test file for the waves module.

## Notes
- Stryker numbers tests per run, so the same test id in different reports can mean different tests. Several tests check that merging re-keys these ids.
- A shard's plan saying it finished does not make a file complete. `mergeReports` reports a file as incomplete if no slice actually produced its mutants.
