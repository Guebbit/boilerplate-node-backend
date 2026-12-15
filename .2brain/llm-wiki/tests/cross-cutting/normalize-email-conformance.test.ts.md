---
source: tests/cross-cutting/normalize-email-conformance.test.ts
source_sha256: 8e4c02c3f8970cdf36d91b612415017a71e6d9afa2fe88a5c8cd939fac825d4f
context_sha256: 6f904417ffd2740aa868df497978610e1cd3424b9bab7473297e5c434e39b987
generated_at: 2026-12-14T12:58:25.632548+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/normalize-email-conformance.test.ts

## Purpose
A conformance test that runs the shared case list `shared/cases/normalize-email.cases.yaml` against the TypeScript `canonicalMailbox` function. The same cases are meant to be answered identically by the PHP twin's budget keys, so this test helps keep the two implementations in agreement.

## Key elements
- `mailboxCase`: a zod schema that extends `caseBase` with two string fields. `email` is the address as submitted, and `mailbox` is the mailbox it delivers to.
- `describeCases('normalize-email', mailboxCase, ...)`: registers the test suite. For each case, the callback asserts `canonicalMailbox(one.email)` equals `one.mailbox`.

## Relationships
- `src/infrastructure/persistence/normalize-email.ts`: provides `canonicalMailbox`, the function under test.
- `tests/support/cases.ts`: imported through the `@tests/cases` alias. It provides `caseBase` and `describeCases`, which supply the base case schema and the suite-building helper.

## Notes
- The test file contains no case data. The header comment names `shared/cases/normalize-email.cases.yaml` as the source, so edit that file to add or change expectations.
- This file does not show how `describeCases` finds the YAML file. Presumably the suite name `'normalize-email'` maps to it, but check `tests/support/cases.ts` to confirm.
