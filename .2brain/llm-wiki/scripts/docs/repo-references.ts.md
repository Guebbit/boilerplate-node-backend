---
source: scripts/docs/repo-references.ts
source_sha256: 659b3f2173e1b8d522eaf89a0387bdace1a2944aaa58df82f4d487f8d2ddfe09
context_sha256: 53fbf9a5fda27286049c65cba00d951d23979f6d15651f60c62475644fd80329
generated_at: 2026-12-29T05:07:39.598850+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/repo-references.ts

## Purpose
Shared machinery for deciding whether a path cited in a comment or doc still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `local/comment-links` ESLint rule (source comments), so the two checkers agree on what counts as a real path. Each caller keeps its own extra policy on top of these primitives. Markdown resolves `./relative` tokens through VitePress routing and bare `boilerplate-vue-frontend/...` tokens against the paired repo. `.ts` comments use the policy in `scripts/eslint/comment-links.ts`.

## Key elements
- `ALLOWED`: list of `{ prefix, reason }` entries for paths that legitimately don't exist in a clean checkout. Examples are `tmp/`, `node_modules/`, generated files, `dist/`, `.env`, and optional per-module files such as `service.ts` and `emails.ts`. Each entry must carry a reason.
- `allowed(token)`: true if the token ends in a generated suffix (`.generated.ts`, `asyncapi.public.yaml`) or matches an `ALLOWED` prefix. A bare directory name and a directory on the way to an allowed prefix also match.
- `NOT_A_PATH`: regex for characters that mark a span as prose, a glob, a type or a command rather than one path. These include whitespace, quotes, brackets, `*`, `<`, `>`, `…` and others.
- `trackedTargets(root)`: runs `git ls-files`, then returns `{ targets, roots }`.
  - `targets` holds every tail of every tracked path, plus every directory on the way and its tails.
  - `roots` holds the top-level entries.
  - `.2brain/` files and files deleted but not yet staged are excluded.
  - The sets are precomputed so each lookup is a single hash.
- `resolves(targets, token)`: tries the token with several spellings (`''`, `.ts`, `.tsx`, `.js`, `.vue`, `.json`, `.yaml`, `.yml`, `.md`, `/index.ts`, `/index.js`) against `targets`.
- `claimsAPath(roots, token)`: decides whether a token claims a path in this repo at all. It does if the last segment looks like a filename with a known extension, or if the first segment is a real top-level entry in the repo. This keeps `text/event-stream` or `try/catch` from being flagged.
- `readAliases()`: reads `compilerOptions.paths` from `tsconfig.json`, stripping `//` comment lines first because the file is JSONC. It returns `{ prefix, target }` pairs.
- `throughAliases(aliases, token)`: rewrites an `@alias/…` token to the path it names. Tokens starting with `@` that no alias claims return `undefined`, since they are npm packages. Wildcard aliases match by prefix and bare ones must match whole.
- `gitEnvironment`: re-exported from `../git-base`.

## Relationships
- Imports `gitEnvironment` from `scripts/git-base.ts`, which it re-exports and uses for its `git ls-files` call.
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts`, which it uses to locate `tsconfig.json`.
- `scripts/docs/check-references.ts` and `scripts/eslint/comment-links.ts` are the two consumers named in the module doc.
- `scripts/docs/audit-citations.ts` and `scripts/docs/code-citations.ts` are related through the dependency graph. The visible content doesn't show how they use this file.
- Tests are in `tests/unit/scripts/docs/repo-references.test.ts`. `code-citations.test.ts` and `mutation/ci/waves.test.ts` are also linked in the graph.

## Notes
- Adding to `ALLOWED` is meant to be an argued exception. A path with no reason to be absent belongs in the findings instead.
- The `.2brain/` exclusion exists so a stale mirror `.md` page can't vouch for a deleted source file, because `.md` is one of the accepted spellings.
- `FILENAME` is anchored on the last path segment and rejects dot-led suffix conventions such as `.visual.cy.ts`.
- The rest of the file (from `throughAliases` onward) was not visible, so any further exports are not documented here.
