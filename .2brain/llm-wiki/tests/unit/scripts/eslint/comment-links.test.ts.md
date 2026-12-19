---
source: tests/unit/scripts/eslint/comment-links.test.ts
generated_at: 2026-12-19T04:48:39.070774+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/comment-links.test.ts

## Purpose
A liveness check for the local ESLint rule `comment-links`. It doesn't enumerate cases. False positives already show up when the rule runs over the repo's roughly 1,000 files during `npm run lint`. What lint can't show is a rule that has silently stopped matching anything, because that looks the same as a clean run. This test supplies one known-bad input to tell the two apart.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('comment-links', commentLinks as never, {...})`: runs the rule with no valid cases and one invalid case.
- The invalid case is a comment, `// Built by src/infrastructure/adapters/no-such-file.ts.`, that refers to a file path that is not expected to exist. It must report exactly one error with `messageId: 'stale'`.

## Relationships
- Imports `commentLinks` from `scripts/eslint/comment-links.ts`, the rule under test. The import is cast `as never` to satisfy `RuleTester`'s typing.

## Notes
- `valid` is intentionally empty. Don't expand this into a full case table, since the file's header says that was removed on purpose.
- The test depends on the referenced path not existing in the repo. If a file ever appears at that path, the test would stop reporting `stale`.
