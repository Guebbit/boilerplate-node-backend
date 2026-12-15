---
source: src/modules/users/tests/unit/password-hash-conformance.test.ts
generated_at: 2026-12-14T12:31:12.175310+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/password-hash-conformance.test.ts

## Purpose
A conformance test that runs a shared list of password-hash cases against this module's argon2id verifier. According to the header comment, the cases come from a YAML file (`password-hash.cases.yaml` under `src/modules/users/cases/`). The PHP twin's password hashes must answer the same cases identically, so this file checks that the TypeScript side agrees with them.

## Key elements
- `hashCase`: a zod schema that extends `caseBase` with three fields:
  - `password` (string)
  - `stored` (string), the stored PHC hash string
  - `expect` (boolean), whether the password should verify
- `describeCases('users/password-hash', hashCase, ...)`: registers the cases under the name `users/password-hash`. For each case, the callback asserts that `verifyPassword(one.password, one.stored)` resolves to `one.expect`.

## Relationships
- `src/modules/users/password-hash.ts`: provides `verifyPassword`, the function under test.
- `tests/support/cases.ts`: the file imported through the `@tests/cases` alias. It provides `caseBase` and `describeCases`, which handle loading and running the cases.

## Notes
- The callback returns a promise (`expect(...).resolves`). The harness awaits it, so case callbacks can be async.
- The file only declares the case shape and the assertion. The cases themselves live in the YAML file named in the header comment.
