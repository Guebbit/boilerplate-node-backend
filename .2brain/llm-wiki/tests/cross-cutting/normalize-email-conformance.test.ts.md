---
source: tests/cross-cutting/normalize-email-conformance.test.ts
source_sha256: 8e4c02c3f8970cdf36d91b612415017a71e6d9afa2fe88a5c8cd939fac825d4f
context_sha256: 6f904417ffd2740aa868df497978610e1cd3424b9bab7473297e5c434e39b987
generated_at: 2026-12-14T08:30:43.686384+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/normalize-email-conformance.test.ts

## Purpose
A conformance test that runs the shared case file `shared/cases/normalize-email.cases.yaml` against `canonicalMailbox`. The same cases are meant to be answered identically by the PHP twin's budget keys, so this test keeps the TypeScript and PHP implementations in agreement.

## Key elements
- `mailboxCase`: a zod schema extending `caseBase` with two string fields: `email` (the address as submitted) and `mailbox` (the mailbox it delivers to).
- `describeCases('normalize-email', mailboxCase, ...)`: registers the test suite for the `normalize-email` case set. For each case it asserts `canonicalMailbox(one.email)` equals `one.mailbox`.

## Relationships
- `src/infrastructure/persistence/normalize-email.ts`: provides `canonicalMailbox`, the function under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, imported through the `@tests/cases` alias. They handle loading and validating the cases and generating the tests.

## Notes
- The test file holds no case data. To add or change expected behavior, edit the shared YAML file, not this test.
- The file name suggests the case set is looked up by the `'normalize-email'` name. How `describeCases` resolves that name to the YAML file is not visible here.
