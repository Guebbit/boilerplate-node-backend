---
source: scripts/ci/known-until.ts
source_sha256: 04892d84100e5f9f6507be1edf4e2a0d3483e6c14bebb1095101f0699316ddc3
context_sha256: fba19bdef90344322c5feb29878a361aaa6626f9366d8d09bda502c269bf2552
generated_at: 2026-12-24T23:29:37.296335+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/known-until.ts

## Purpose
A CI script (`npm run check:expiry`) that reads dates the repo has written down for revisiting, such as ignored security findings or documented exceptions, and enforces them. It warns 14 days before a date and fails once the date has passed, so renewing one has to be a deliberate commit. The file header says the frontend carries a byte-identical copy.

## Key elements
- `Expiry` (interface): one found date, with a `label` (`file: what`) and a `date` (`YYYY-MM-DD`, UTC).
- `expiriesIn(file, text)`: parses a file's content and returns its `Expiry[]` in file order. It recognises:
  - `# known-until: <date>` lines.
  - `Review by: <date>` lines. A trailing period is tolerated.
  - Markdown table rows whose last column is headed `Review by`. The row label is the first cell with backticks stripped.
- `judgeExpiries(entries, today)`: returns `{ failures, warnings }`.
  - A failure is a date that is malformed or already past.
  - A warning is a date within `WARN_DAYS` (14) days.
- Entry-point block: runs only when the script is invoked as `known-until.ts`.
  - It scans `.github/grype/*.yaml` (if the directory exists) and the vetting document named in the script's file list.
  - It prints `[expiry]` warnings and failures, then a count of dates read.
  - It sets exit code 1 on any failure.

## Relationships
- `tests/unit/scripts/ci/known-until.test.ts` tests `expiriesIn` and `judgeExpiries`. The entry-point guard lets it import them without reading the repo.
- `scripts/ci/licence-check.ts` is a neighbouring CI script. Nothing in this file imports or calls it.

## Notes
- It fails if no dates are found at all ("the sweep reads nothing"), so a format change that breaks parsing is caught.
- "Today" is the UTC date from `new Date().toISOString()`, and day differences are rounded.
- Table detection resets on any line that doesn't start with `|`, so the `Review by` header only applies to its own table.
- Dates are not validated while parsing. Malformed ones are reported as failures in `judgeExpiries`.
- The script's hard-coded file list names a Markdown file under `docs/build/`. I could not confirm that path exists in this repository, so check it against the actual docs tree.
