---
source: tests/unit/scripts/mutation/ci/merge.test.ts
generated_at: 2026-12-19T04:49:19.365069+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/merge.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/merge.ts`, which folds the Stryker reports of a GitHub mutation-testing sweep's shards into a single report. The tests use hand-built, minimal Stryker reports shaped like real ones. In a sliced file's report, every mutant is present, and the mutants outside the slice carry the slice ignorer's reason.

## Key elements
- **Fixtures**
  - `FILE` and `SCOPE`: one 40-line fixture file (the path string `'src/a.ts'` is a made-up fixture name, not a real repository file).
  - `slice(from, to)`: builds a sliced `Unit`.
  - `shard(name, ...units)`: builds a `CiShard`.
  - `mutant(...)`: builds a mutant. A status of `Ignored` gets `SLICE_IGNORE_REASON` as its `statusReason`.
  - `report(...)`: builds a `StrykerReport` with one test file.
  - `halves()`: two shard reports that split the file at line 20. Both number their tests `'0'`, but the tests are different.
  - `reportOf`, `mutantsOf`, `testName`: helpers for the `overlayReport` tests.
- **`incompleteFiles`**
  - A file counts as covered by its whole unit, or by slices given in any order.
  - A gap in the slices flags the file.
  - A file that no shard touched is flagged.
- **`mergeReports`**
  - Takes each mutant from the slice that ran it, once.
  - When two shards both ran an edge node, the first result wins.
  - Re-keys test ids that two reports numbered the same.
  - Leaves out files that are only partly finished.
  - Leaves out a file whose mutants every slice skipped, even when the plan says it finished.
  - Drops the first shard's `config`.
- **`overlayReport`**
  - Takes the files the partial run measured from the partial report, and all other files from the whole report.
  - Keeps each mutant pointing at its own test when both reports used test id `0`.
  - Gives every mutant a unique id.
- **`renderHtml`**
  - Replaces the `app.report = …` line in Stryker's HTML template.
  - Escapes `</script>` as `"<"+"/script>"`.
  - Throws an error mentioning `app.report` if the template doesn't contain that line.
- **`tally` and `formatSummary`**
  - `tally` scores timeouts as killed and leaves ignored mutants out. The fixture gives a score of 50 and a `byStatus` count.
  - `formatSummary` lists the files that could not be measured, and reports that no finished shard produced a score.

## Relationships
- Tests `incompleteFiles`, `mergeReports`, `overlayReport`, `renderHtml`, `tally`, `formatSummary`, and the `ShardReport` and `StrykerReport` types from `scripts/mutation/ci/merge.ts`.
- Imports `SLICE_IGNORE_REASON` from `scripts/mutation/ci/slice-ignorer.ts`, so the fixtures mark mutants outside a slice the same way the real ignorer does.
- Imports the `CiShard`, `ScopeFile`, and `Unit` types from `scripts/mutation/ci/waves.ts` to build the planned scope and shards.
- `scripts/mutation/ci/cli.ts`, `scripts/testing/run-suite.ts`, and `tests/unit/scripts/mutation/ci/waves.test.ts` are neighbors in the graph. This file doesn't import them directly.

## Notes
- The tests use global `describe`, `it`, and `expect`, with no import. The test runner must provide them.
- The `tally` test calls its scoring "the way the ratchet does". It treats `Timeout` as killed and excludes `Ignored`.
- `mergeReports` treats a file as incomplete when no slice actually ran its mutants, even if the shard plan lists the file as finished.
