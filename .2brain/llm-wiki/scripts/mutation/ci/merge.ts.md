---
source: scripts/mutation/ci/merge.ts
source_sha256: 36e33803b5e61e6a33f9c9da98c89483d8479c9142e76c404b9c99e21b4f8a32
context_sha256: 2de44ad648e2ca9714d01d188ab3416c73a262e2a93b85290800e234c441ef57
generated_at: 2026-12-14T07:20:59.727908+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/ci/merge.ts

## Purpose

Folds the Stryker reports from every shard of a GitHub mutation sweep into one report: one HTML page, one merged JSON report for the ratchet, and one run-page summary. It also lays a local partial run over a whole report (`overlayReport`), so the single report on disk stays whole after a diff run.

## Key elements

- `StrykerReport`, `ShardReport`, `MergeResult` – exported types. `StrykerReport` is the subset of Stryker's `mutation-testing-report-schema` that this file reads and writes. `ShardReport` pairs a `CiShard` plan entry with its report. `MergeResult` holds the merged report plus the `incomplete` file list.
- `incompleteFiles(scope, finished)` – returns the scope files whose physical lines are not fully covered by the finished shards' unit spans. It judges by line ranges rather than report contents, because Stryker omits files that have no mutants.
- `mergeReports(finished, scope)` – the main merge:
  - A mutant takes the result of the report that actually ran it. The first report wins an edge node.
  - Test ids are re-keyed through `mergeTests`.
  - Mutant ids are renumbered.
  - Incomplete files are dropped from the output.
  - The top-level fields of the first report are kept, minus `config`.
- `overlayReport(whole, partial)` – files the partial run measured replace the whole report's entries. Other files are kept. Test and mutant ids are renumbered.
- `renderHtml(template, report)` – swaps the `app.report = …` line of a shard's Stryker `index.html` for the merged JSON. It throws if that line is missing.
- `formatSummary({ report, incomplete, weakest })` – builds the GitHub-flavoured Markdown summary for the run page. The rest of its implementation is not visible here.
- Internal helpers:
  - `mutantKey` – identifies a mutant by mutator, replacement and location.
  - `skippedBySlice` – detects `Ignored` mutants whose reason is `SLICE_IGNORE_REASON`.
  - `mergeTests` – re-keys tests by file, name and line, and returns a `remap` function.
  - `collectMutants` and `record` – gather per-file `ran` and `seen` mutant sets.

## Relationships

- `slice-ignorer.ts` – supplies `SLICE_IGNORE_REASON`, the status reason that marks a mutant as belonging to another slice.
- `waves.ts` – supplies the `CiShard` and `ScopeFile` types and `spanOf`, which gives the line span of a unit for coverage checks.
- Likely consumers are `cli.ts` and `run-diff.ts`. The file header describes the sweep merge and the post-diff overlay, but the visible content does not show their imports.
- Tests: `tests/unit/scripts/mutation/ci/merge.test.ts` exercises this file. `waves.test.ts` and `tests/support/spec-walk.ts` are graph neighbors, and no interaction with them is visible here.

## Notes

- Stryker numbers test and mutant ids per report, so ids are never comparable across reports until remapped.
- If a mutant was seen but never run by any report (`ran.size < seen.size`), its file is added to `incomplete`. This should not happen when every slice finished.
- Incomplete files are left out of the merged report, so the ratchet records nothing for them rather than a partial score.
- `finished` should be passed in a stable order, because the first report wins edge nodes.
- `overlayReport` merges tests with the partial run first, so a test known to both reports keeps its newer entry.
- `renderHtml` escapes `<` as `<"+"` so JSON content cannot close the surrounding `<script>` tag.
