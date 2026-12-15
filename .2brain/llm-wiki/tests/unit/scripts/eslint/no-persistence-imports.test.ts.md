---
source: tests/unit/scripts/eslint/no-persistence-imports.test.ts
source_sha256: 766cabb31bb0d8a94af223d767a75d891098018edcb303f514f00b74fdc4ab15
context_sha256: 40aa82ff2e82790444bc32a1ae25f37694d85d46ffce6152fce295a9fda73efa
generated_at: 2026-12-14T14:12:32.559926+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-persistence-imports.test.ts

## Purpose
Unit test for the custom ESLint rule `noPersistenceImports`. It confirms the rule still fires by running a single known-bad import through ESLint's `RuleTester`. The header comment refers to `comment-links.test.ts` for why these rule tests carry one known-bad input each and no case table.

## Key elements
- `tester`: a `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `STRICT`: the rule options `[{ bindings: ['Repository', 'Model'], paths: true }]`. It turns on both the binding-name check and the path check.
- `tester.run('no-persistence-imports', ...)`: runs the rule with an empty `valid` list and one `invalid` case.
  - The invalid case is `import { userRepository } from '@modules/users';`, with `STRICT` options. It expects exactly one error with `messageId: 'binding'`.
  - The import goes through a barrel, so the specifier gives nothing away and only the binding name triggers the violation.

## Relationships
- Imports `noPersistenceImports` from `scripts/eslint/no-persistence-imports.ts`, the rule under test. It is cast `as never` when passed to `RuleTester`.
- Relies on the rule's options schema accepting `bindings` and `paths`, and on the rule reporting a `binding` message id.

## Notes
- There are no `valid` cases, and no case exercises the path half of the rule (`paths: true` is set, but only the `binding` message id is asserted).
- The `as never` cast bypasses type checking between the rule's type and `RuleTester`'s expected type.
