---
source: scripts/testing/report-results.ts
generated_at: 2026-12-24T23:35:01.862583+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/report-results.ts

## Purpose
A `tsx` script (`npm run test:report`) that reads a test runner's Jest-style JSON report and prints a summary. The summary attributes results to a module and shows where the time went, which a raw log doesn't show. The header says the frontend's copy is a declared fork, not kept in sync and not checked (`SHARED_FILES` doesn't list it).

## Key elements
- **`REPO_ROOT`**: `process.cwd()`. Used instead of `__dirname` or `import.meta.url` so the file works unchanged in both CommonJS and ESM repos.
- **`DEFAULT_REPORT`**: the default report path, `tmp/reports/test-report.json` under the repo root. The `test:*:report` scripts write there.
- **`SLOWEST`**: 8, the number of rows in each "slowest" section.
- **`SuiteResult` / `Report`**: types for the slice of Jest's `--json` output that is read.
- **`bucketOf(file)`**: maps a test path to a label, using the path alone.
  - `src/modules/<name>/…` gives `<name>`.
  - `tests/<layer>/…` gives `(<layer>)`.
  - Other `src/<area>/…` gives `(<area>)`.
  - Anything else gives `(other)`.
- **`seconds(ms)`**: formats milliseconds as `1.2s`.
- **`readReport(file)`**: parses the JSON. If the file is missing, it prints how to produce one and exits with code 2.
- **Top-level flow** (no exported API; everything runs on import):
  1. Takes the report path from `argv[2]`, or uses the default.
  2. Aggregates suites, tests, failures and time per bucket.
  3. Sorts modules alphabetically first, then the parenthesised layer buckets.
  4. Prints a headline with totals and summed suite time.
  5. Prints the per-bucket table.
  6. Prints the slowest suites.
  7. Prints the slowest individual tests.
  8. Prints failures, grouped by bucket, with file and first failure line.

## Relationships
No graph neighbors. The file is self-contained and is meant to be run through the `test:*:report` npm scripts, which produce the report it reads.

## Notes
- It exits 0 on success even when tests failed, by design. The runner has already gated on the result, and a second verdict here could duplicate or contradict it. The only non-zero exit is code 2 for a missing report.
- Suite "time" is `endTime - startTime` summed across suites. With parallel workers this exceeds real wall-clock time. A suite with no timings counts as 0 ms.
- Only tests with `status === 'failed'` count as failures. Only the first line of the first failure message is shown.
- Layer buckets are sorted after modules on purpose, because `(` sorts before letters in ASCII.
- Totals in the headline come from the report's `num*` fields (defaulting to 0), not from recounting the suites. The per-bucket test counts are recounted from `assertionResults`.
- Path-based bucketing assumes the `src/modules/<name>/tests/` convention and needs no registry.
