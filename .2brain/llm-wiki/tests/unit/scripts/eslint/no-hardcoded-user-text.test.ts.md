---
source: tests/unit/scripts/eslint/no-hardcoded-user-text.test.ts
source_sha256: 6fbac88050a076403aa80fd071f3a40a1bbfd6ba11c92ad38514332f4dc57f8f
context_sha256: 69739d7e2ba55d0c7d8a0655122296b7814ec7e6d26f3422ae2aa1654953c367
generated_at: 2026-12-14T09:27:05.313093+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/no-hardcoded-user-text.test.ts

## Purpose
Unit test for the custom ESLint rule `no-hardcoded-user-text`. It uses ESLint's `RuleTester` to confirm the rule still reports a known-bad input. The header comment says this file is one of four rule tests that each carry a single known-bad input and no case table, and refers to `comment-links.test.ts` for the reasoning.

## Key elements
- `tester`: a `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('no-hardcoded-user-text', noHardcodedUserText as never, {...})`: runs the rule with:
  - `valid: []`: no valid cases.
  - `invalid`: one case, `rejectResponse(response, 404, ['Product not found']);`, which is expected to produce one error with `messageId: 'literal'`.

## Relationships
- Imports `noHardcodedUserText` from `scripts/eslint/no-hardcoded-user-text.ts`, which is the rule under test. The import is cast `as never` to satisfy `RuleTester`'s typing.

## Notes
- The test only covers the `literal` message ID. It does not cover any valid (allowed) code or any other report types.
- The invalid case shows that a hardcoded string inside an array passed to `rejectResponse` is flagged as user-facing text.
