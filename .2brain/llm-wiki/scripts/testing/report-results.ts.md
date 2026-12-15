---
source: scripts/testing/report-results.ts
generated_at: 2026-12-14T10:16:35.240697+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/report-results.ts

## Purpose
A `tsx` CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module, where the time went, and which module each failure belongs to. The frontend has a declared fork of this file that is not kept in sync or checked (`SHARED_FILES` doesn't list it).

## Key elements
- `REPO_ROOT` — `process.cwd()`, used instead of `__dirname` or `import.meta.url` so the file works unchanged in both CommonJS and ESM repos. It assumes the script is started via `npm run`.
- `DEFAULT_REPORT` — the default report location under the repo root (`tmp/reports/test-report.json`), where the `test:*:report` scripts write. A path passed as the first CLI argument overrides it.
- `SLOWEST` — 8, the number of rows in each "slowest" section.
- `SuiteResult` / `Report` — the slice of Jest's `--json` output the script reads: suite names, start and end times, per-assertion status, duration and failure messages, and the aggregate counts.
- `bucketOf(file)` — maps a test path to a bucket label:
  - `src/modules/<name>/...` gives `<name>`.
  - `tests/<layer>/...` gives `(<layer>)`.
  - `src/<area>/...` gives `(<area>)`.
  - Anything else gives `(other)`.
- `seconds(ms)` — formats milliseconds as `1.2s`.
- `readReport(file)` — parses the JSON. If the file is missing, it prints how to produce a report and exits with code 2.
- Top-level script body, which prints in order:
  1. A headline with totals, passed, failed and pending counts, and summed suite time.
  2. A per-bucket table of suites, tests, failed and time.
  3. The slowest suites.
  4. The slowest individual tests.
  5. A failures list, only when there are failures.

## Relationships
None. The file is standalone and imports only `node:fs` and `node:path`. It reads a JSON report produced by the `*:report` npm scripts.

## Notes
- It always exits 0 once a report is read. The runner already gated on pass or fail, and a second verdict here could duplicate or contradict it. Only a missing report exits non-zero (2).
- Module rows sort first, alphabetically, and layer or area buckets in parentheses sort last. This is done deliberately, because `(` sorts before letters in ASCII.
- The "suite time" total sums per-suite durations. With parallel workers it exceeds the real wall-clock time, even though the variable is named `wall`.
- Suites missing `startTime` or `endTime` (for example a crash on import) count as 0 ms rather than NaN.
- Each failure is shown with only the first line of its first failure message.
- The "slowest tests" section uses each assertion's `duration`, treating a missing value as 0.
- The table header says `module`, even though layer and area buckets appear in the same column.
