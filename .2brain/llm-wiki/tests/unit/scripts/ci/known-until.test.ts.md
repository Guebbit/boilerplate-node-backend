---
source: tests/unit/scripts/ci/known-until.test.ts
source_sha256: 41f2af26ab16b25f81a43b0a89b6f72109e56705f1a9ffd42779f6dd7de205de
context_sha256: a61bc1babf1af358272a8cf4e3b7c3739cadc77072f0892a9a4477c0de368087
generated_at: 2026-12-19T06:37:01.289305+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/ci/known-until.test.ts

## Purpose
Unit tests for `scripts/ci/known-until.ts`. They pin down which written-down expiry dates are extracted from text files, and when a date produces a warning versus a failure.

## Key elements
- **`describe('expiriesIn')`**: checks that `expiriesIn(fileName, text)` extracts three kinds of date:
  - a standalone `Review by: <date>` line, labelled `<file>: Review by`;
  - rows of a table whose header column is `Review by`, labelled `<file>: <first-column text>` with backticks removed (e.g. `<file>: vite 5.4`);
  - a `# known-until: <date>` comment in a YAML file, labelled `<file>: known-until`.

  Tables without a `Review by` column are ignored. Their dates are not returned.
- **`at(date)`**: local helper that builds a single-entry expiry list (`label: 'f: x'`).
- **`describe('judgeExpiries')`**: checks `judgeExpiries(expiries, today)`, which returns `{ failures, warnings }`:
  - silent when the date is more than 14 days ahead (2027-01-15 vs. today 2026-12-31);
  - warns from 14 days ahead through the day itself, with the message `f: x: expires on 2027-01-14 (14 days).`;
  - fails the day after the date, with `f: x: expired on <date>. Fix it, or renew the date on purpose.`;
  - fails a non-date value such as `soon`, with `f: x: "soon" is not a YYYY-MM-DD date`, instead of passing it.

## Relationships
- Imports `expiriesIn` and `judgeExpiries` from `scripts/ci/known-until.ts`. That file is the only code under test.
- `tests/unit/infrastructure/adapters/image-store-s3.test.ts` is a graph neighbour. This file's content shows no direct interaction with it.

## Notes
- `judgeExpiries` takes "today" as an explicit string argument, so the tests use a fixed date (`2026-12-31`) and do not depend on the clock.
- The boundaries are inclusive: exactly 14 days ahead and the expiry day itself both warn, and only the following day fails.
