---
source: tests/unit/scripts/mutation/baseline.test.ts
source_sha256: ac57cd9f2af6689da132cdf17eb28614c207b4f091d2d522a34081dc2a782769
context_sha256: 6ea5b75deeef46604c4d2b84e94f0f9a0892de240be9672964aabe5f084f46ee
generated_at: 2026-12-14T14:13:54.092387+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/mutation/baseline.test.ts

## Purpose
Unit tests for `scripts/mutation/baseline.ts`, the per-file mutation-score ratchet used as a gate. The tests pin the central asymmetry: improvements move the baseline up, regressions never move it down. They run against synthetic Stryker-shaped reports (and temp directories) so no real mutation run is needed.

## Key elements
- **Fixture helpers** — `report(...[file, statuses])`, `scores(...[file, score])` and `baselineOf(...[file, score])` build fixtures from tuples. This avoids path-like object keys, which trip the naming-convention lint rule. Shared constants: `FILE`, `OTHER`, `NEWCOMER`, `GONE`.
- **`scoresFromReport`** — score is killed as a percentage of viable mutants. Timeouts count as killed. Non-viable statuses (`CompileError`, `RuntimeError`, `Ignored`) are excluded from the denominator. A file with no viable mutants scores 100. An all-survived file scores 0 and is kept. Files are scored independently.
- **`compareToBaseline`** — verdicts are `regressed`, `improved`, `held`, `new` and `removed`. A drop within `SCORE_TOLERANCE` is not a regression. With no baseline, every file is `new`.
- **`nextBaseline`** — the ratchet for a full run. It records improvements, keeps the higher value on a regression, records new files (including at 0) and drops files no longer mutated. It is monotonic over repeated runs and stamps `generatedAt` with a parseable timestamp.
- **`formatRegressions`** — returns `''` when nothing regressed. Otherwise the message names the file and both scores (formatted like `90.00`), and points to `tmp/reports/mutation/index.html` and `mutation:check`.
- **`compareMerged`** — grades a partial (sharded-sweep) round. Baseline files that were not measured are not reported as `removed`. It still flags regressions and marks unseen files as `new`.
- **`mergeIntoBaseline`** — the ratchet for partial rounds. It leaves unmeasured files untouched, keeps the higher value on a regression, records new files and stamps the time.
- **`readReportsUnder`** — uses a temp dir to check that every Stryker report file written under nested shard directories is merged into one score map.
- **`missingFromReport`** — the partial-run guard, a `describe` block that opens near the end of the visible content. It is imported, but its cases are not described here.

## Relationships
- Imports `SCORE_TOLERANCE`, `compareToBaseline`, `compareMerged`, `missingFromReport`, `formatRegressions`, `mergeIntoBaseline`, `nextBaseline`, `readReportsUnder`, `scoresFromReport` and the `MutationBaseline` type from `scripts/mutation/baseline.ts`. That module is the only code under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a sibling test in the same mutation tooling area. No direct interaction is visible in this file.

## Notes
- Capitalized "KEEPS" in test names marks the critical ratchet cases: a regression must never lower the baseline, or `--update` would launder drops.
- The tolerance is described as a measurement error bar for the timeout/survivor race, not slack.
- Removing a file from the mutate scope is surfaced as `removed` rather than ignored. Only a full run (`compareToBaseline`) may report it; `compareMerged` never does.
