---
source: src/modules/users/tests/unit/password-hash-conformance.test.ts
source_sha256: fd3520a3b6af2c8ed8f6493b8fc18900cf9dc41d10c215f2d574701868eb06c0
context_sha256: bde06aa6542cb20a52678efc1c99cf2d49d999380172d0c6ddb46fca1f4c2876
generated_at: 2026-12-25T00:38:44.971792+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/password-hash-conformance.test.ts

## Purpose
Conformance test that runs a shared set of password-hash cases against this module's argon2id verifier (`verifyPassword` in `src/modules/users/password-hash.ts`). The cases are the ones the PHP twin's password hashes must answer identically, so the test checks that the TypeScript and PHP implementations agree.

## Key elements
- `hashCase`: a zod schema that extends `caseBase` with `password` (string), `stored` (the PHC string, as a string) and `expect` (boolean, whether the pair should verify).
- `describeCases('users/password-hash', hashCase, ...)`: registers the cases under the name `users/password-hash`. For each case it calls `verifyPassword(one.password, one.stored)` and asserts the promise resolves to `one.expect`.

## Relationships
- `src/modules/users/password-hash.ts`: provides `verifyPassword`, the function under test.
- `tests/support/cases.ts`: imported through the `@tests/cases` alias. It provides `caseBase` and `describeCases`, the shared case-loading and test-registration harness.

## Notes
- The callback returns a promise, and the harness awaits it. The assertion is `expect(...).resolves.toBe(...)`.
- The test file doesn't list its cases. The header comment names a `password-hash.cases.yaml` file under `src/modules/users/cases/` as their source. Add or change cases there, not here.
