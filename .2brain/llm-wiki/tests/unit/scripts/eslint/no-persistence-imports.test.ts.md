---
source: tests/unit/scripts/eslint/no-persistence-imports.test.ts
source_sha256: 766cabb31bb0d8a94af223d767a75d891098018edcb303f514f00b74fdc4ab15
context_sha256: 40aa82ff2e82790444bc32a1ae25f37694d85d46ffce6152fce295a9fda73efa
generated_at: 2026-12-14T09:27:10.139857+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-persistence-imports.test.ts

## Purpose
Unit test for the custom ESLint rule `noPersistenceImports`. It uses ESLint's `RuleTester` to confirm the rule still fires on a known-bad import. The file carries a single invalid case and no valid cases, and its header points to `comment-links.test.ts` for why the rule tests are kept this small.

## Key elements
- `tester`: a `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `STRICT`: the rule options `[{ bindings: ['Repository', 'Model'], paths: true }]`. These turn on both the binding-name check and the path check.
- `tester.run('no-persistence-imports', noPersistenceImports as never, ...)`: runs the rule with `valid: []` and one invalid case.
- The invalid case is `import { userRepository } from '@modules/users';` with `STRICT` options. It expects one error with `messageId: 'binding'`.

## Relationships
- Imports `noPersistenceImports` from `scripts/eslint/no-persistence-imports.ts`, which is the rule under test. The test depends only on the rule's exported name, its `binding` message ID, and its `bindings` and `paths` options.

## Notes
- The invalid case imports through a barrel. The specifier `@modules/users` gives nothing away, so only the binding name `userRepository` can trigger the violation. The case therefore tests the binding match specifically, not the path match.
- The rule is cast `as never` to get past `RuleTester`'s type expectations.
- There are no valid cases, so this test does not check that clean imports pass. It also does not exercise the `paths` branch, even though `paths: true` is set.
