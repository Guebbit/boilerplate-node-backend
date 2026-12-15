---
source: tests/unit/scripts/eslint/controller-chain-must-catch.test.ts
source_sha256: a482af28e35c8444680f117e11481dbba0290886e8cf5b7518841ef4c87c344c
context_sha256: c9ccf6439afca7ee1a045d9cf62c0cb13529ba73a46ca4af5d8ddd1b4e3a063a
generated_at: 2026-12-14T14:11:54.941456+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/controller-chain-must-catch.test.ts

## Purpose
Unit test that checks the custom ESLint rule `controller-chain-must-catch` still fires. It uses ESLint's `RuleTester` with a single known-bad input and no case table. The header comment defers to `comment-links.test.ts` for the reasoning behind that choice, which it applies to "these four rule tests".

## Key elements
- `tester`: a `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('controller-chain-must-catch', controllerChainMustCatch as never, {...})`: runs the rule with:
  - `valid`: an empty array.
  - `invalid`: one case, an exported arrow-function handler `getThings` that calls `service.list().then(...)` with no `.catch`. It expects exactly one error with `messageId: 'missing'`.

## Relationships
- Imports `controllerChainMustCatch` from `scripts/eslint/controller-chain-must-catch.ts`, the rule under test. The import is cast `as never` to satisfy `RuleTester`'s typing.

## Notes
- There are no valid cases, so the test only guards against the rule going silent. It does not check for false positives.
- The test asserts only the message ID (`missing`), not the message text or error location.
