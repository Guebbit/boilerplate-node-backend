---
source: tests/cross-cutting/outbox-backoff-conformance.test.ts
source_sha256: 889faac3b5f2b0542d3bb1982ca43d23d75ff3a2fb6ea53b7741fc819e827582
context_sha256: d052576a4809da2e88ec929f83572555102508fcbbaeeec801d25231879c97f9
generated_at: 2026-12-14T12:58:30.205007+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/outbox-backoff-conformance.test.ts

## Purpose
Conformance test for the outbox retry backoff. It runs the shared cases in `shared/cases/outbox-backoff.cases.yaml` against the TypeScript `outboxBackoffMs`. The PHP twin's outbox relay must answer the same cases identically, so both implementations stay in step.

## Key elements
- `backoffCase`: a zod schema that extends `caseBase` with two fields.
  - `failedAttempts`: a positive integer, the number of dispatches that have failed.
  - `delayMs`: a positive integer, the expected wait in milliseconds before the next attempt.
- `describeCases('outbox-backoff', backoffCase, ...)`: registers the suite. For each case, the callback asserts `outboxBackoffMs(one.failedAttempts)` equals `one.delayMs`.

## Relationships
- `src/kernel/outbox.ts`: provides `outboxBackoffMs`, the function under test, imported through the `@kernel/outbox` alias.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, imported through the `@tests/cases` alias. These supply the shared case-loading and suite-registration machinery. This file only defines the case shape and the assertion.

## Notes
- The test has no inline data. Cases come from the YAML file, which is shared with the PHP implementation. To change the expected backoff values, edit that file, not this test.
- This file does not show how `describeCases` finds the YAML file. It is presumably keyed by the `'outbox-backoff'` name, but that is not visible here.
