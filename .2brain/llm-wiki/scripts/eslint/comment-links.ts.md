---
source: scripts/eslint/comment-links.ts
source_sha256: 0c92a6a30bfa73efa2786bf80fdda036847209522a20c6d8aed670c3d165a045
context_sha256: daff9a26dfeb1145749d4cfc829951355cbc799c840941a7fef335ecadad5cdd
generated_at: 2026-12-14T10:08:38.937518+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/comment-links.ts

## Purpose
Defines an ESLint rule, `commentLinks`, that scans every comment in a file for references to `.ts`/`.tsx` files and reports any that don't resolve to a real file. It keeps comments from pointing at files that were renamed or removed. Comments aren't in the AST, so the rule walks the token stream via `sourceCode.getAllComments()`.

## Key elements
- `commentLinks`: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It is type `problem`, takes no options, and reports a single message id, `stale`. On `Program`, it checks each comment and reports at the comment's `loc` with the offending reference as `{{reference}}`.
- `URL_LIKE`: regex that blanks `scheme://…` and `www.…` text before scanning, so external links are exempt.
- `TS_SEGMENT` / `TS_REFERENCE`: regex pieces that match a `.ts`/`.tsx` path. A segment is a normal word or a `<placeholder>`. Placeholders are part of the pattern, so a path like `src/modules/<name>/module.ts` is captured whole and then skipped.
- `targets()`: lazily caches `trackedTargets(ROOT)` (tracked files and their roots) once per lint run.
- `resolvesTsReference(reference, filename)`: decides whether a reference is valid:
  1. References containing `<` are always accepted.
  2. `./` and `../` references are resolved against the directory of the file containing the comment, using `existsSync`.
  3. Everything else is valid if `claimsAPath` is false, or it matches `allowedPathPrefix`, or it `resolves` by suffix against the tracked files.

## Relationships
- `scripts/docs/repo-references.ts`: supplies the shared machinery (`allowed`, `trackedTargets`, `resolves`, `claimsAPath`). The same machinery is used to check `.ts` citations in `docs/*.md`.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used as the root for the tracked-file lookup.
- `scripts/eslint/index.ts`: the neighbor that presumably registers this rule. That wiring isn't visible in this file.
- `tests/unit/scripts/eslint/comment-links.test.ts`: the unit test for the rule.

## Notes
- Markdown or plan-doc references in comments are deliberately not checked. The header explains that a pattern broad enough to catch every way a doc can be named would flag ordinary prose, and one matching a filename missed bare names.
- URLs are exempt because the repo can't control whether external links rot.
- `./`-relative paths are checked against the actual file location. Other paths are matched by suffix against git-tracked files, as the docs checker does.
- The tracked-file cache is module-level and not invalidated within a process.
