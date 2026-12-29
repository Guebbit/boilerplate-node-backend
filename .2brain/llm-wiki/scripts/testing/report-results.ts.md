---
source: scripts/testing/report-results.ts
source_sha256: fb8b60fa9ac730baff262685b87bd15deeb1ece6f5def075ed32fb5f3236c79c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T05:56:42.328417+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/report-results.ts

## Purpose
A CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module, the slowest suites and tests, and failures named by module. It is a read-only reporter. The frontend's copy is a declared fork of this file. It is not kept in sync or checked, because `SHARED_FILES` doesn't list it.

## Key elements
- **`REPO_ROOT`**: `process.cwd()`. It is used instead of `__dirname` or `import.meta.url` so the same file works unchanged in CommonJS and ESM repos.
- **`DEFAULT_REPORT`**: the default report location, where the `test:*:report` scripts write. It is a generated `test-report.json` under `tmp/reports` in the working directory, not a checked-in file. The first CLI argument overrides it.
- **`SLOWEST`**: 8, the number of rows in each "slowest" section.
- **`SuiteResult` / `Report`**: types for the slice of Jest's `--json` output the script reads.
- **`bucketOf(file)`**: maps a test path to a bucket label.
  - `src/modules/<name>/...` gives `<name>`.
  - `tests/<layer>/...` gives `(<layer>)`.
  - Other `src/<area>/...` gives `(<area>)`.
  - Anything else gives `(other)`.
- **`seconds(ms)`**: formats milliseconds as `1.2s`.
- **`readReport(file)`**: parses the JSON. If the file is missing, it prints how to produce one and exits with code 2.
- **Bucket roll-up**: one pass over the suites accumulates suites, tests, failed count and time per bucket. Modules sort alphabetically first, then the parenthesised layer buckets.
- **Output sections**:
  - A headline with totals and summed suite time.
  - A per-bucket table.
  - The slowest suites.
  - The slowest tests.
  - Failures, printed only if any exist. Each failure shows its bucket, file and the first line of its failure message.

## Relationships
No graph neighbors. It is a standalone script. It reads only the JSON report written by the `test:*:report` scripts, and its comments point to `scripts/mutation/baseline.ts` for the same `process.cwd()` choice and to `docs/build/testing-quickstart.md`.

## Notes
- The script runs at module top level, so importing it executes it.
- It always exits 0 after a successful read. The runner has already gated on pass/fail, so a second verdict here could duplicate or contradict it. The only non-zero exit is 2, for a missing report.
- The "suite time" total sums per-suite durations. With parallel workers it exceeds real wall-clock time, even though the variable is named `wall`.
- Missing `startTime`/`endTime` count as 0, so a suite that crashed on import contributes no time instead of `NaN`.
- Only tests with status `'failed'` count as failures.
- Path matching assumes the layout `src/modules/<name>/tests/` and `tests/<layer>/`. Paths are normalised to forward slashes first.
