---
source: scripts/eslint/comment-links.ts
generated_at: 2026-12-29T05:54:18.667411+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/comment-links.ts

## Purpose
An ESLint rule, `commentLinks`, that checks every comment in a file for dangling file references. It flags comments that cite a `.ts`/`.tsx` file that no longer exists, and comments that name a private note (a `.work/` path or an untracked all-capitals markdown file such as `PLAN.md`). A renamed file or a deleted private note would otherwise leave the comment pointing at nothing.

## Key elements
- **`commentLinks`**: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It takes no options and has two message IDs, `stale` and `private`. On `Program`, it loops over `context.sourceCode.getAllComments()`, because comments are not in the AST. It reports each unresolved match against the whole comment's location.
- **`URL_LIKE`**: matches `scheme://…` and `www.…` strings. These are blanked out of the comment text before scanning, so external links are exempt.
- **`TS_REFERENCE`** and **`TS_SEGMENT`**: match a `.ts`/`.tsx` path. Each segment is either an ordinary word or a `<placeholder>`. Placeholders are part of the regex, so a path like `src/modules/<name>/module.ts` is captured whole and then skipped.
- **`NOTE_REFERENCE`**: matches `.work/...` paths and all-capitals `.md` names.
- **`targets()`** and **`targetsCache`**: a module-level cache of `trackedTargets(ROOT)`, which returns the tracked file set and the roots. It is read once per lint run.
- **`resolvesTsReference(reference, filename)`**: decides whether a `.ts` reference is valid:
  - A reference containing `<` is always accepted.
  - A `./` or `../` reference is resolved against the directory of the file the comment is in, and checked with `existsSync`.
  - Any other reference passes if it doesn't claim a path under a known root (`claimsAPath`), if it matches an allowed gitignored-but-real prefix (`allowedPathPrefix`), or if it resolves by suffix against the tracked files (`resolves`).

## Relationships
- **`scripts/docs/repo-references.ts`**: supplies the shared machinery `allowed`, `trackedTargets`, `resolves` and `claimsAPath`. This applies the same suffix-matching rules that `scripts/docs/check-references.ts` applies to `docs/*.md`.
- **`scripts/modules-on-disk.ts`**: provides `REPO_ROOT`, which is imported as `ROOT` and passed to `trackedTargets`.
- **`scripts/eslint/index.ts`**: the neighbor in the graph where the rule would be registered. The file itself doesn't show this.
- **`tests/unit/scripts/eslint/comment-links.test.ts`**: the unit test for this rule.

## Notes
- Deliberately unchecked: any `.md` name that isn't all-capitals, and plan names written without an extension (for example `OFFLINE_PAYMENTS_3`). A pattern that wide would reject ordinary prose.
- A `.work/` reference never resolves, since nothing under that folder is tracked, so it is always reported as `private`. An all-capitals `.md` is reported only if git doesn't track it.
- The `stale` message tells authors to wrap the varying part of a path in `<angle-brackets>` if it is a placeholder rather than a real file.
- `targetsCache` is never invalidated, so changes to tracked files during a long-lived process, such as an editor integration, won't be seen.
