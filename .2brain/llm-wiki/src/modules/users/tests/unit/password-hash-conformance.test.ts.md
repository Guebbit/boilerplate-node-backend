---
source: src/modules/users/tests/unit/password-hash-conformance.test.ts
generated_at: 2026-12-19T06:25:22.357687+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/password-hash-conformance.test.ts

## Purpose
Conformance test that runs a shared set of password-hash cases against this module's argon2id verifier. The header comment says the PHP twin's password hashes must answer the same cases identically, so both implementations are checked against the same data. The header comment names `src/modules/users/cases/password-hash.cases.yaml` as the cases file. This test file itself defines no cases.

## Key elements
- `hashCase`: a zod schema that extends `caseBase` with three fields: `password` (string), `stored` (string, the stored PHC hash) and `expect` (boolean, whether they should verify).
- `describeCases('users/password-hash', hashCase, ...)`: registers the cases under the name `users/password-hash`. For each case it calls `verifyPassword(one.password, one.stored)` and asserts that the promise resolves to `one.expect`. The harness awaits the returned promise.

## Relationships
- `src/modules/users/password-hash.ts`: provides `verifyPassword`, the function under test.
- `tests/support/cases.ts`: provides `caseBase` and `describeCases`, imported through the `@tests/cases` alias. `describeCases` is the harness that drives the case loop.

## Notes
- A case passes whether `expect` is `true` or `false`, as long as `verifyPassword` resolves to that value.
