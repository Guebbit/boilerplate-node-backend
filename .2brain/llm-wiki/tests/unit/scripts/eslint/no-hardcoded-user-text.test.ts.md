---
source: tests/unit/scripts/eslint/no-hardcoded-user-text.test.ts
source_sha256: 6fbac88050a076403aa80fd071f3a40a1bbfd6ba11c92ad38514332f4dc57f8f
context_sha256: 69739d7e2ba55d0c7d8a0655122296b7814ec7e6d26f3422ae2aa1654953c367
generated_at: 2026-12-14T14:12:28.035185+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-hardcoded-user-text.test.ts

## Purpose
Unit test for the custom ESLint rule `no-hardcoded-user-text`. It uses ESLint's `RuleTester` to confirm the rule still reports a hardcoded user-facing string. The header comment says that each of the four rule tests carries one known-bad input and no case table, and points to `comment-links.test.ts` for the reasoning.

## Key elements
- `tester`: a `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('no-hardcoded-user-text', ...)`: runs the rule with:
  - `valid: []`: no valid cases.
  - `invalid`: one case, `rejectResponse(response, 404, ['Product not found']);`, which is expected to produce one error with `messageId: 'literal'`.

## Relationships
- Imports `noHardcodedUserText` from `scripts/eslint/no-hardcoded-user-text.ts` and passes it to `RuleTester`, cast `as never` to sidestep type incompatibility with ESLint's rule type.

## Notes
- Coverage is deliberately minimal: there are no valid cases and only one invalid case. It acts as a smoke test that the rule fires, not as a full behavioral spec.
- The test asserts only the `messageId` (`'literal'`), not the message text or location.
