---
source: scripts/testing/report-results.ts
source_sha256: fb8b60fa9ac730baff262685b87bd15deeb1ece6f5def075ed32fb5f3236c79c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:26:53.384565+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/testing/report-results.ts

## Purpose
A `tsx` CLI script (`npm run test:report`) that reads a Jest-style JSON test report and prints a summary a raw log can't give: results grouped by module and where the time went. It only reports; it never gates the build. The frontend has a declared, unchecked fork of this file (not listed in `SHARED_FILES`).

## Key elements
- `REPO_ROOT` — `process.cwd()`, used instead of `__dirname`/`import.meta.url` so the file works unchanged in both CommonJS and ESM repos.
- `DEFAULT_REPORT` — the default report location (a `tmp/reports/` JSON file under the repo root), used unless a path is passed as the first CLI argument.
- `SLOWEST` — number of rows (8) in the "slowest" sections.
- `SuiteResult` / `Report` — interfaces for the slice of Jest's `--json` output that is read.
- `bucketOf(file)` — maps a test file path to a bucket label:
  - `src/modules/<name>/...` becomes `<name>`.
  - `tests/<layer>/...` becomes `(layer)`.
  - `src/<area>/...` becomes `(area)`.
  - Anything else becomes `(other)`.
- `readReport(file)` — parses the JSON. If the file is missing, it prints how to produce one and exits with code 2.
- `Bucket` / `buckets` — per-bucket totals of suites, tests, failed tests and milliseconds, built in one pass over `testResults`.
- `rows` — buckets sorted alphabetically with modules first and parenthesised layer buckets last.
- Output sections, printed in order:
  - a headline with totals and summed suite time
  - a per-bucket table
  - the slowest suites
  - the slowest individual tests
  - failures (only if any), each with its bucket, file and first line of the failure message

## Relationships
No graph neighbors. It interacts only with the filesystem: it reads a report file that the `*:report` npm scripts write.

## Notes
- Everything runs at module top level, so importing the file executes it.
- "Time" is the sum of per-suite `endTime - startTime`. With parallel workers it exceeds real wall-clock time, even though the variable is named `wall`.
- Missing timings count as 0 (for example, a suite that crashed on import).
- Only tests with status `failed` count as failures. Pending tests appear only in the headline count.
- It always exits 0 after a successful read. The runner has already made the pass/fail decision, and this script deliberately doesn't repeat it.
- Headline counts come from the report's `num*` fields, while table counts come from `assertionResults`, so the two can differ.
