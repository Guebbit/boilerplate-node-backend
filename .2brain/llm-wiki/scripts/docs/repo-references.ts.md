---
source: scripts/docs/repo-references.ts
generated_at: 2026-12-19T04:30:45.665811+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/repo-references.ts

## Purpose
Shared machinery for deciding whether a path cited in a comment still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of `local/comment-links` (every source comment), so the two checkers agree on what counts as a real path. Policies that differ between them stay in those callers: markdown resolves `./relative` tokens through VitePress routing and bare `boilerplate-vue-frontend/...` tokens against the paired repo.

## Key elements
- `ALLOWED`: list of `{ prefix, reason }` entries for paths that legitimately don't exist in a clean checkout. Examples are `tmp/`, `node_modules/`, generated files, `.env`, build output, and optional per-module files that a tier may not carry. Every entry must carry a reason.
- `allowed(token)`: true if the token ends in one of the generated-file suffixes or matches an `ALLOWED` prefix. A bare directory name and a directory on the way to an allowed path also match.
- `NOT_A_PATH`: regex for characters that mark a span as prose, a glob, a type or a command rather than one path. These include whitespace, quotes, brackets, `*`, `<>`, `…` and backticks.
- `trackedTargets(root)`: runs `git ls-files` and returns `{ targets, roots }`.
  - `targets` is a set of every tail of every tracked path, plus every directory on the way and its tails.
  - `roots` is the set of top-level entries.
  - It skips the `.2brain/` mirror and files deleted from disk but not yet staged.
- `resolves(targets, token)`: checks the token against `targets` under several spellings. These are bare, with an extension (`.ts`, `.tsx`, `.js`, `.vue`, `.json`, `.yaml`, `.yml`, `.md`), or as a directory index (`index.ts`, `index.js`).
- `claimsAPath(roots, token)`: decides whether a token claims a path in this repo at all. It qualifies if its last segment is a real filename (via the `FILENAME` regex) or its first segment is a top-level entry in the repo.
- `readAliases()`: reads `compilerOptions.paths` from the repo's TypeScript config, stripping `//` comment lines first because the file is JSONC. It returns `{ prefix, target }` pairs.
- `throughAliases(aliases, token)`: rewrites an `@alias/…` token to its real path. It returns `undefined` for an unclaimed `@scope/name`, which is treated as an npm package. Wildcard aliases match by prefix and bare aliases must match whole.
- Re-exports `gitEnvironment` from `../git-base`.

## Relationships
- Imports `gitEnvironment` from `scripts/git-base.ts` and uses it as the env for `git ls-files`. It re-exports it for consumers.
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts`, which it uses to locate the TypeScript config.
- Consumed by `scripts/docs/check-references.ts` and `scripts/eslint/comment-links.ts`. The doc header names these as the two checkers built on its primitives.
- `scripts/docs/audit-citations.ts` and `scripts/docs/code-citations.ts` are related neighbors in the graph. The visible portion of this file doesn't show how they use it.
- Tested by `tests/unit/scripts/docs/repo-references.test.ts`.

## Notes
- `trackedTargets` precomputes a set of tails so each lookup is one hash rather than an `endsWith` scan across thousands of files and many spellings.
- Excluding the `.2brain/` mirror stops a stale mirror page from vouching for a deleted source file.
- `roots` comes from the file list, not from `targets`. Otherwise a nested path such as `notes/model.ts` would make `notes` look top-level.
- `FILENAME` rejects a bare extension and dot-led suffix conventions. `claimsAPath` checks only the last segment so such suffixes aren't mistaken for files.
- A slash alone doesn't make a token a path. `text/event-stream` and `try/catch` are examples that don't qualify.
- `ALLOWED` is meant to be argued entries, not a mute button. A path with no reason to be absent belongs in the findings.
