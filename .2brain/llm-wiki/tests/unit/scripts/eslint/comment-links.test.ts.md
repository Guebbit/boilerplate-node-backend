---
source: tests/unit/scripts/eslint/comment-links.test.ts
generated_at: 2026-12-14T09:26:27.465852+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/comment-links.test.ts

## Purpose
A liveness check for the local ESLint rule `comment-links`. It confirms the rule still reports at least one known-bad input. The file deliberately has no exhaustive case table. The rule already runs over the repo's ~1,000 files on every `npm run lint`, so false positives show up there. A rule that has silently stopped matching looks the same as a clean lint run, and this test is what distinguishes the two.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('comment-links', commentLinks as never, {...})`: runs the rule with no valid cases.
- The single invalid case is a comment referencing a nonexistent path, `src/infrastructure/adapters/no-such-file.ts`, followed by `const a = 1;`. It expects one error with `messageId: 'stale'`.

## Relationships
- Imports `commentLinks` from `scripts/eslint/comment-links.ts`, the rule under test. It is cast `as never` to satisfy `RuleTester`'s typing.
- The test depends on that rule exposing a `stale` message ID, and on it flagging comment paths that don't resolve to a real file.

## Notes
- `valid` is empty on purpose, and the test should stay minimal. Add a case only for a new rule-level liveness concern, not to cover edge cases.
- The invalid case depends on the referenced path not existing in the repo.
