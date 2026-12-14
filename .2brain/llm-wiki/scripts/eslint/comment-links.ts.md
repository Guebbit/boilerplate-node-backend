---
source: scripts/eslint/comment-links.ts
source_sha256: 0c92a6a30bfa73efa2786bf80fdda036847209522a20c6d8aed670c3d165a045
context_sha256: daff9a26dfeb1145749d4cfc829951355cbc799c840941a7fef335ecadad5cdd
generated_at: 2026-12-14T07:19:09.437680+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/comment-links.ts

## Purpose
Defines a custom ESLint rule, `commentLinks`, that flags stale `.ts`/`.tsx` file references inside comments. A comment citing a file that no longer exists is reported, so renamed or removed files don't leave comments pointing at nothing. Because comments aren't in the AST, the rule scans the token stream's comments (`getAllComments()`).

## Key elements
- `commentLinks` — the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It takes no options and reports one message ID, `stale`. On `Program`, it iterates every comment, blanks URLs, finds `.ts`/`.tsx` references, and reports each unresolved one at the comment's location.
- `URL_LIKE` — regex that blanks `scheme://…` and `www.…` text before scanning, so external links are exempt.
- `TS_SEGMENT` / `TS_REFERENCE` — regexes matching a `.ts`/`.tsx` path. A path segment may be a plain word or a `<placeholder>`. Placeholders are built into the regex so a path like `src/modules/<name>/module.ts` is captured whole and then skipped.
- `targets()` — lazily caches the result of `trackedTargets(ROOT)` (the tracked-file set and its roots) once per lint run.
- `resolvesTsReference(reference, filename)` — decides whether a reference is valid:
  - A reference containing `<` always passes.
  - A `./` or `../` reference is resolved against the directory of the file containing the comment, using `existsSync`.
  - Any other reference passes if it doesn't claim a path (`claimsAPath`), is covered by the allowed gitignored-but-real exceptions (`allowedPathPrefix`), or matches a tracked file by suffix (`resolves`).

## Relationships
- `scripts/docs/repo-references.ts` — supplies the shared machinery: `allowed`, `trackedTargets`, `resolves`, `claimsAPath`. The same logic is used to check citations in `docs/*.md`.
- `scripts/modules-on-disk.ts` — provides `REPO_ROOT`, used as the root for `trackedTargets`.
- `scripts/eslint/index.ts` — a neighbor in the graph. It presumably registers this rule, but the file itself doesn't show that.
- `tests/unit/scripts/eslint/comment-links.test.ts` — the unit test for this rule.

## Notes
- External URLs are deliberately not checked. They are what the third-party-code rule asks for, and the repo can't stop them rotting.
- Markdown or plan-doc references are deliberately not checked. A pattern wide enough to catch every way a doc can be named would flag ordinary prose, and a filename pattern missed bare names like `OFFLINE_PAYMENTS_3`.
- The tracked-file cache is module-level, so it is not refreshed within a single process.
- The error message tells authors to fix the reference or wrap the varying part in `<angle-brackets>`.
