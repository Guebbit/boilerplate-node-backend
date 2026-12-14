---
source: tests/unit/scripts/eslint/controller-chain-must-catch.test.ts
source_sha256: a482af28e35c8444680f117e11481dbba0290886e8cf5b7518841ef4c87c344c
context_sha256: c9ccf6439afca7ee1a045d9cf62c0cb13529ba73a46ca4af5d8ddd1b4e3a063a
generated_at: 2026-12-14T09:26:34.142767+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/controller-chain-must-catch.test.ts

## Purpose
Unit test that confirms the custom ESLint rule `controller-chain-must-catch` still fires on its known failure case. It carries a single known-bad input and no case table, following a convention its header comment attributes to `comment-links.test.ts` for these four rule tests.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('controller-chain-must-catch', ...)`: runs the rule with an empty `valid` list and one `invalid` case.
- The invalid case is an exported handler (`getThings`) that calls `service.list().then(...)` with no `.catch`. It expects exactly one error with `messageId: 'missing'`.

## Relationships
- Imports `controllerChainMustCatch` from `scripts/eslint/controller-chain-must-catch.ts` and runs it through the `RuleTester`. The import is cast `as never` to satisfy the `RuleTester` typing.

## Notes
- `valid` is intentionally empty, so this test only checks that the rule reports the missing-catch case. It does not check that the rule leaves correct code alone.
