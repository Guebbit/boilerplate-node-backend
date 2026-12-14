---
source: tests/unit/scripts/mutation/ci/merge.test.ts
generated_at: 2026-12-14T09:28:54.136742+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/ci/merge.test.ts

## Purpose
Unit tests for `scripts/mutation/ci/merge.ts`, which folds the per-shard Stryker reports from a GitHub mutation sweep into a single report. Fixtures are hand-built, minimal Stryker reports. A sliced file's report holds every mutant, and the mutants belonging to other slices are marked with the slice ignorer's reason.

## Key elements
- **Fixture helpers**
  - `FILE` and `SCOPE`: one fixture file path (the string `'src/a.ts'`, a made-up path used only inside the tests, not a real repository file) with 30 counted lines and 40 physical lines.
  - `slice(from, to)`: builds a `Unit` for part of that file.
  - `shard(name, ...units)`: builds a `CiShard` with `errors: 0`.
  - `mutant(...)`: builds a mutant. When the status is `Ignored`, it carries `SLICE_IGNORE_REASON`.
  - `report(...)`: builds a `StrykerReport` with one test file.
  - `halves()`: two `ShardReport`s that split the file at line 20. Each half numbers its tests `'0'` independently, so the ids collide on purpose.
  - `reportOf` / `mutantsOf` / `testName`: helpers for building multi-file reports and reading results back.
- **`incompleteFiles` tests**: a file counts as complete when its whole unit ran or when its slices cover it in any order. A gap, or no shard at all, flags the file.
- **`mergeReports` tests**:
  - Each mutant is taken once, from the slice that actually ran it.
  - When two shards both ran an edge node, the first result wins.
  - Test ids that collide across reports are re-keyed, and each mutant's `coveredBy` stays valid.
  - A file with an unfinished part is omitted from the merged report and listed in `incomplete`.
  - A file whose mutant every slice skipped is also marked incomplete, even if the plan says it finished.
  - The first shard's `config` is dropped from the merged report.
- **`overlayReport` tests**: files the partial run measured come from the partial report, and all other files come from the whole report. `coveredBy` still points at the right test when both reports numbered a test `0`. Every mutant gets a unique id.
- **`renderHtml` tests**: injects the report into Stryker's `app.report = …` line, escaping `</script>` as `"<"+"/script>"`. Throws an error matching `/app\.report/` when the template lacks that line.
- **`tally` / `formatSummary` tests**: the score counts `Timeout` as killed and leaves `Ignored` out (1 Killed + 1 Timeout of 4 scored = 50). The summary lists files that could not be measured.

## Relationships
- Tests `merge.ts` directly, through `formatSummary`, `incompleteFiles`, `mergeReports`, `overlayReport`, `renderHtml`, `tally` and the `ShardReport` and `StrykerReport` types.
- Imports `SLICE_IGNORE_REASON` from `slice-ignorer.ts` so the fixtures mark other-slice mutants the way the real slicer does.
- Imports the `CiShard`, `ScopeFile` and `Unit` types from `waves.ts` to build shard and slice fixtures. It does not run the wave-planning code, which is covered by the sibling `waves.test.ts`.

## Notes
- Fixture ids and line numbers are chosen so that the correct slice and test are recoverable after merging. Changing them can quietly weaken the assertions.
- The scoring test mirrors the "ratchet" scoring convention.
