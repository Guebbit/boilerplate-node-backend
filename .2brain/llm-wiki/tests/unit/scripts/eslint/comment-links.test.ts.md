---
source: tests/unit/scripts/eslint/comment-links.test.ts
generated_at: 2026-12-19T06:38:05.617708+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/comment-links.test.ts

## Purpose
A liveness check for the local ESLint rule `comment-links`. It doesn't enumerate cases. The rule already runs over the repo's roughly 1,000 files on every `npm run lint`, so false positives show up there. A rule that has silently stopped matching anything looks like a clean lint run, and this test catches that case. It does so with one known-bad input.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('comment-links', commentLinks as never, {...})`: runs the rule with no `valid` cases and one `invalid` case.
- The invalid case is a comment, `// Built by src/infrastructure/adapters/no-such-file.ts.`, followed by `const a = 1;`. It references a nonexistent file path and must report exactly one error with `messageId: 'stale'`.

## Relationships
- Imports `commentLinks` from `scripts/eslint/comment-links.ts` and exercises it directly. It is the only dependency.
- The `as never` cast bypasses type checking between the rule's type and the `RuleTester` signature.

## Notes
- `valid` is intentionally empty. The file's header says the exhaustive case table was removed on purpose.
- Add new cases here only for liveness. Rely on `npm run lint` over the repo to find false positives.
- The test relies on the path referenced in the comment not existing. If a file with that name were created, the test would fail.
