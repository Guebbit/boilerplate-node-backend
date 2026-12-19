---
source: scripts/ci/known-until.ts
source_sha256: 04892d84100e5f9f6507be1edf4e2a0d3483e6c14bebb1095101f0699316ddc3
context_sha256: 0da3c11c16e97d4633e18b8b4aeb9f2bf998bab62d72e98d5ac2c3826adafb1f
generated_at: 2026-12-19T04:25:47.350746+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/known-until.ts

## Purpose
A CI script (`npm run check:expiry`) that reads the dates the repo has written down for revisiting (ignored vulnerability findings, "review by" exceptions) and enforces them. It warns 14 days ahead and fails once a date has passed, so renewing a date has to be a deliberate commit. The frontend carries a byte-identical copy.

## Key elements
- `Expiry` — interface `{ label, date }`. `label` is `file: what`, and `date` is a `YYYY-MM-DD` string (UTC).
- `expiriesIn(file, text)` — parses one file's text and returns its expiries in file order. It recognizes:
  - lines of the form `# known-until: <date>`;
  - lines of the form `Review by: <date>`, with an optional trailing period;
  - table rows in a table whose last column header is `Review by`. The label uses the row's first cell with backticks removed. A table is tracked until a non-`|` line resets it.
- `judgeExpiries(entries, today)` — returns `{ failures, warnings }`. A failure is a date that isn't `YYYY-MM-DD` or has already passed (days left < 0). A warning is a date 0–14 days away (`WARN_DAYS`).
- Entry-point block — runs only when the script is invoked as `known-until.ts`. It collects `.github/grype/*.yaml` (if the directory exists) plus `docs/operate/dependency-drill.md`. It then prints warnings with `console.warn` and failures with `console.error`, and prints the count of dates read. It sets exit code 1 on any failure.

## Relationships
- `tests/unit/scripts/ci/known-until.test.ts` tests `expiriesIn` and `judgeExpiries`. The entry-point guard lets it import them without reading the repo.

## Notes
- The script fails if it finds no dates at all ("the sweep reads nothing"), which guards against the parsers silently matching nothing.
- `today` is taken from `new Date().toISOString().slice(0, 10)`, so comparisons are in UTC.
- A malformed date is reported as a failure, not skipped.
- The script is detected as the entry point by `path.basename(process.argv[1])`, so renaming the file breaks that check.
- `docs/operate/dependency-drill.md` is read unconditionally, so a missing file throws. The grype directory is optional.
