---
source: scripts/ci/known-until.ts
source_sha256: 04892d84100e5f9f6507be1edf4e2a0d3483e6c14bebb1095101f0699316ddc3
context_sha256: fba19bdef90344322c5feb29878a361aaa6626f9366d8d09bda502c269bf2552
generated_at: 2026-12-24T04:15:16.399313+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ci/known-until.ts

## Purpose
A CI script (`npm run check:expiry`) that reads the dates the repo has written down for reviewing ignored findings or exceptions. It warns 14 days before a date and fails once the date has passed, so renewing one has to be a deliberate commit. The header says the frontend carries a byte-identical copy of this file.

## Key elements
- `Expiry` — interface: `label` (`file: what`, to locate the line) and `date` (`YYYY-MM-DD`, UTC).
- `expiriesIn(file, text)` — extracts the expiries from one file's text, in file order. It matches three forms:
  - `# known-until: <date>` lines.
  - `Review by: <date>` lines. A trailing period is tolerated.
  - Markdown table rows whose table has a column headed `Review by`. The row's last cell is the date, and the label uses the first cell with backticks removed. A line that doesn't start with `|` resets the table state.
- `judgeExpiries(entries, today)` — returns `{ failures, warnings }`.
  - A malformed or unparseable date is a failure.
  - A date before today is a failure ("expired on …").
  - A date 0–14 days away is a warning.
- Entry-point block — runs only when the script is invoked as `known-until.ts`.
  - It scans `.github/grype/*.yaml` (if the directory exists) and the markdown file `docs/operate/dependency-drill.md`.
  - It prints `[expiry]` warnings and failures, then a count of dates read.
  - It sets `process.exitCode` to 1 on any failure.

## Relationships
- `tests/unit/scripts/ci/known-until.test.ts` tests the exported `expiriesIn` and `judgeExpiries`. The entry-point guard lets it import them without reading the repo.
- `scripts/ci/licence-check.ts` is a neighbor in the same CI scripts directory. The file content shows no direct interaction.

## Notes
- The scan fails if no dates are found at all ("the sweep reads nothing"). This guards against the parsers silently matching nothing.
- "Today" is `new Date().toISOString().slice(0, 10)`, so the comparison is in UTC.
- Only the table's last column is read, and only when that column's header cell is exactly `Review by`.
- Because the file is duplicated byte-for-byte in the frontend, edit both copies together.
