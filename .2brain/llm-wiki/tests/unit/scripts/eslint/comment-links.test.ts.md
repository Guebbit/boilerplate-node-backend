---
source: tests/unit/scripts/eslint/comment-links.test.ts
generated_at: 2026-12-14T14:11:51.259108+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/comment-links.test.ts

## Purpose
A liveness test for the local ESLint rule `comment-links`. It confirms the rule still reports at least one known-bad input. The file deliberately has no exhaustive case table. Each local rule already runs against the repo's roughly 1,000 files on every `npm run lint`, so false positives show up there. What lint cannot reveal is a rule that has silently stopped matching anything, because that looks the same as a clean run. One invalid snippet per rule distinguishes the two.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('comment-links', commentLinks as never, ...)`: runs the rule with an empty `valid` list and one `invalid` case. The `as never` cast bypasses the rule's type mismatch with `RuleTester`.
- The invalid case is a comment referencing a nonexistent path (`// Built by src/infrastructure/adapters/no-such-file.ts.`), and it must produce an error with `messageId: 'stale'`.

## Relationships
- Imports the `commentLinks` rule from `scripts/eslint/comment-links.ts` and is the only test of it shown here. It relies on that rule reporting a `stale` message for a comment that points at a file that doesn't exist.

## Notes
- Keep this test minimal. Per the header comment, the "exhaustive cases are gone on purpose".
- `valid` is intentionally empty, since false-positive coverage comes from linting the real repo.
