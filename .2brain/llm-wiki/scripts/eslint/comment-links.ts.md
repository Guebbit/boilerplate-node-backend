---
source: scripts/eslint/comment-links.ts
source_sha256: ce059656e87053da9d04a3494ffe8cd460d57498bc05a560568031005689d577
context_sha256: daff9a26dfeb1145749d4cfc829951355cbc799c840941a7fef335ecadad5cdd
generated_at: 2026-12-29T05:07:55.218004+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/comment-links.ts

## Purpose
Defines an ESLint rule, `commentLinks`, that checks every comment in a file for two kinds of dangling reference. One is a `.ts`/`.tsx` path that no longer exists. The other is a pointer to a private, untracked note such as a file under `.work/` or an all-capitals markdown file. Both go stale when files are renamed or when a note is deleted after its change lands. The rule walks the token stream because comments are not in the AST.

## Key elements
- `commentLinks`: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It takes no options and has two message IDs, `stale` and `private`. On `Program`, it scans each comment from `context.sourceCode.getAllComments()` and reports against the comment's location.
- `URL_LIKE`: a regex that blanks URLs before scanning, so external links are never matched or flagged.
- `TS_SEGMENT` and `TS_REFERENCE`: build the `.ts`/`.tsx` path regex. A segment is either a normal word or a `<placeholder>`. Placeholders are part of the match so a path like `src/modules/<name>/module.ts` is captured whole and then skipped.
- `NOTE_REFERENCE`: matches `.work/...` paths and all-capitals markdown names (letters, digits, `_` and `-`, ending in `.md`).
- `targets()` and `targetsCache`: read `trackedTargets(ROOT)` once per lint run and reuse the result across files.
- `resolvesTsReference(reference, filename)`: decides whether a `.ts` reference is valid.
  - A reference containing `<` always passes.
  - `./` and `../` references are resolved against the directory of the file being linted, using `existsSync`.
  - Any other reference passes if it doesn't claim a tracked path (`claimsAPath`), if it matches an allowed gitignored exception (`allowedPathPrefix`), or if it resolves against tracked files (`resolves`).

## Relationships
- `scripts/docs/repo-references.ts`: supplies the shared matching helpers `allowed`, `trackedTargets`, `resolves` and `claimsAPath`. The same logic backs `scripts/docs/check-references.ts` for `docs/*.md`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, used here as `ROOT` to load the tracked-file set.
- `scripts/eslint/index.ts`: the neighbor that registers or exports this rule. The file itself only shows that `commentLinks` is exported.
- `tests/unit/scripts/eslint/comment-links.test.ts`: the unit test for this rule.

## Notes
- External URLs are exempt on purpose: a link to a `.ts` file elsewhere is what the third-party-code rule asks for, and this repo can't control whether it rots.
- Other `.md` names, and plan names written without an extension (e.g. `OFFLINE_PAYMENTS_3`), are deliberately unchecked. A pattern that wide would reject ordinary prose.
- Note references are reported unless `resolves` finds them among the tracked files. A `.work/` path never resolves, since nothing under that folder is tracked. An all-capitals `.md` that git does track is accepted.
- Relative `./` and `../` references are resolved against the linted file, unlike doc pages, where the location is unknown. Other references are matched by suffix against all tracked files.
- A `.ts` reference that is flagged can be fixed by correcting the path or by wrapping the varying part in `<angle-brackets>`, as the `stale` message says.
