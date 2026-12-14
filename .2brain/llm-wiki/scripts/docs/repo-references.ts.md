---
source: scripts/docs/repo-references.ts
generated_at: 2026-12-14T07:18:40.407939+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/repo-references.ts

## Purpose

Shared machinery for deciding whether a path cited in a comment still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of `local/comment-links` (every source comment), so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives: markdown resolution of `./relative` tokens (VitePress routing) and bare `boilerplate-vue-frontend/...` tokens (paired repo) stays in `check-references.ts`, and the `.ts`-comment policy stays in `scripts/eslint/comment-links.ts`.

## Key elements

- `ALLOWED` — list of `{ prefix, reason }` entries for paths that legitimately don't exist in a clean checkout (`tmp/`, `node_modules/`, generated outputs under `api.generated/`, optional per-module files, build output like `dist/`, and so on). Every entry must carry a reason.
- `allowed(token)` — true if the token ends in one of the generated-file suffixes or is covered by an `ALLOWED` prefix. It also matches the bare directory itself and any directory on the way to an allowed prefix.
- `NOT_A_PATH` — regex of characters (whitespace, glob, quote, bracket, `<`/`>`, `…` and others) that mark a span as prose, a glob, a type or a command rather than one path.
- `trackedTargets(root)` — runs `git ls-files` and returns `{ targets, roots }`. `targets` holds every tail of every tracked path plus every directory and its tails. `roots` holds the top-level entries. It skips `.2brain/` and files deleted from disk but still listed by git.
- `resolves(targets, token)` — true if the token, tried with a list of extension and `/index` spellings, is in `targets`.
- `claimsAPath(roots, token)` — decides whether a token is claiming a path in this repo. It qualifies if its last segment is a real filename (known extension, non-empty stem, no leading dot) or its first segment is an actual top-level entry in the repo.
- `readAliases()` — reads `compilerOptions.paths` from the root `tsconfig.json` (stripping `//` comment lines first) into `{ prefix, target }` pairs.
- `throughAliases(aliases, token)` — rewrites an `@alias/…` token to its real path. It returns the token unchanged if it doesn't start with `@`, and `undefined` if no alias claims it (an npm package). The rest of the function is not visible in the provided source.
- `gitEnvironment` — re-exported from `../git-base`.

## Relationships

- Imports `gitEnvironment` from `scripts/git-base.ts` (used when running `git ls-files`, and re-exported) and `REPO_ROOT` from `scripts/modules-on-disk.ts` (used to locate the root `tsconfig.json`).
- Consumed by `scripts/docs/check-references.ts` and `scripts/eslint/comment-links.ts`, the two checkers it exists for.
- Neighbors `scripts/docs/audit-citations.ts` and `scripts/docs/code-citations.ts` sit in the same docs-citation tooling. `code-citations.test.ts` and `repo-references.test.ts` are the tests in `tests/unit/scripts/docs/`.
- `src/infrastructure/adapters/cache.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbors, but the visible code shows no direct interaction with them.

## Notes

- Entries in `ALLOWED` are meant to be arguments, not a mute button: a path with no reason to be absent belongs in the findings.
- `trackedTargets` precomputes tails into a `Set` so a sweep of thousands of tokens costs one hash lookup each, rather than many `endsWith` comparisons.
- `.2brain/` is excluded so a stale mirror `.md` page cannot vouch for a source file that no longer exists.
- Root detection uses the file list, not `targets`, because `targets` holds every tail and would make a nested directory look like a top-level one.
- A slash alone does not make a token a path (`text/event-stream`, `try/catch`); this is why `claimsAPath` requires a real filename or an actual repo-root first segment.
- Dot-led suffix conventions (such as visual-test suffixes) are deliberately not treated as filenames.
- Aliases are read from `tsconfig.json` rather than copied, to avoid a second table going stale. A bare alias such as `@types` must match whole, so it doesn't claim `@typescript-eslint/parser`.
