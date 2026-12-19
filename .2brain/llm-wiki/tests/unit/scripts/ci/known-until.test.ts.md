---
source: tests/unit/scripts/ci/known-until.test.ts
source_sha256: 41f2af26ab16b25f81a43b0a89b6f72109e56705f1a9ffd42779f6dd7de205de
context_sha256: 9ca8cd3cee2961999eb2549930ac9d184ba4683b027d2e359e1d4f98f7d4b5f3
generated_at: 2026-12-19T04:47:45.956082+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/known-until.test.ts

## Purpose
Unit tests for `scripts/ci/known-until.ts`. They pin down which written-down expiry dates the script reads from text, and when a date produces a warning or a failure.

## Key elements
- **`describe('expiriesIn')`**: checks that `expiriesIn(fileName, text)` extracts three kinds of date:
  - a `Review by: YYYY-MM-DD` line, labelled `<file>: Review by`;
  - rows in a table whose header includes `Review by`, labelled `<file>: <first column>` with backticks stripped (for example `vite 5.4`);
  - a `# known-until: YYYY-MM-DD` comment, as in a grype ignore file, labelled `<file>: known-until`.
  
  Dates in tables without a `Review by` column are ignored.
- **`at(date)`**: local helper that builds a single expiry entry `{ label: 'f: x', date }`.
- **`describe('judgeExpiries')`**: checks `judgeExpiries(expiries, today)`, which returns `{ failures, warnings }`:
  - A date more than 14 days ahead gives no output.
  - A date 14 days ahead, or today, gives a warning: `f: x: expires on <date> (N days).`
  - A date in the past (from the day after) gives a failure: `f: x: expired on <date>. Fix it, or renew the date on purpose.`
  - A value that isn't a date gives a failure: `f: x: "soon" is not a YYYY-MM-DD date`.

## Relationships
- Imports `expiriesIn` and `judgeExpiries` from `scripts/ci/known-until.ts`, the only code under test. The file's header comment describes the tests as documenting that module's behavior.
- `scripts/scaffold/options.ts` and `tests/unit/infrastructure/adapters/image-store-s3.test.ts` are graph neighbors, but this file doesn't import or reference either.

## Notes
- `judgeExpiries` takes "today" as an explicit argument (`'2026-12-31'` in the tests), so the tests don't depend on the system clock.
- The warning window is inclusive at both ends: exactly 14 days ahead warns, and 15 days ahead (`2027-01-15`) stays silent.
- An unparseable date is reported as a failure, not skipped.
