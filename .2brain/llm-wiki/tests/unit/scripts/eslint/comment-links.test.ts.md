---
source: tests/unit/scripts/eslint/comment-links.test.ts
source_sha256: 82d3635703e1c2f71343170dd09bdac0b9f24bf681105c9873ad4c848b0ab0a5
context_sha256: e4e5ada7bb8de4d47f4734357a19a8101cf313e185c732c39081afcb15fc4319
generated_at: 2026-12-24T04:38:40.077746+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/comment-links.test.ts

## Purpose
A liveness check for the local ESLint rule `comment-links`. It doesn't enumerate cases. False positives already show up when the rule runs over the repo's roughly 1,000 files during `npm run lint`. What lint can't reveal is a rule that has silently stopped matching anything, because that looks the same as a clean run. This test uses one known-bad input to tell the two apart.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `tester.run('comment-links', commentLinks as never, ...)`: runs the rule with no valid cases and a single invalid case.
- The invalid case is a comment (`// Built by <path>.`) that references a path under `src/infrastructure/adapters/` that doesn't exist. It must report one error with `messageId: 'stale'`.

## Relationships
- Imports the `commentLinks` rule from `scripts/eslint/comment-links.ts` and tests it directly. The import is cast `as never` to satisfy `RuleTester`'s typing.

## Notes
- `valid` is intentionally empty, and the case table was removed deliberately. Don't add exhaustive cases here. Self-linting the repo covers false positives.
- The invalid case depends on the referenced path staying nonexistent, so that the "stale" link is detected.
