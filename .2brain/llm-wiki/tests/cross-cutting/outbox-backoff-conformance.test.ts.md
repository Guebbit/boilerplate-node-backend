---
source: tests/cross-cutting/outbox-backoff-conformance.test.ts
source_sha256: 889faac3b5f2b0542d3bb1982ca43d23d75ff3a2fb6ea53b7741fc819e827582
context_sha256: d052576a4809da2e88ec929f83572555102508fcbbaeeec801d25231879c97f9
generated_at: 2026-12-14T08:30:48.030118+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/outbox-backoff-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/outbox-backoff.cases.yaml` against the TypeScript `outboxBackoffMs` function. The same cases are meant to be answered identically by the PHP twin's outbox relay, so both implementations stay in agreement on retry backoff delays.

## Key elements
- `backoffCase`: a zod schema extending `caseBase` with two fields, `failedAttempts` (positive integer, the number of failed dispatches) and `delayMs` (positive integer, the expected wait before the next attempt).
- `describeCases('outbox-backoff', backoffCase, ...)`: registers the suite. For each case, it asserts `outboxBackoffMs(one.failedAttempts)` equals `one.delayMs`.

## Relationships
- `src/kernel/outbox.ts`: provides `outboxBackoffMs`, the function under test (imported via the `@kernel/outbox` alias).
- `tests/support/cases.ts`: provides `caseBase` and `describeCases` (imported via the `@tests/cases` alias). They supply the shared case-loading and test-registration machinery. This file only defines the case shape and the assertion.

## Notes
- The YAML file is the source of truth for expected values. Changing the backoff behavior means updating those cases so the PHP implementation keeps matching.
- The test contains no backoff logic or expected values of its own. All of them come from the shared cases.
- The schema accepts only positive integers, so a case with `failedAttempts` of 0 or a non-positive `delayMs` would fail validation.
