---
source: scripts/docs/repo-references.ts
source_sha256: 659b3f2173e1b8d522eaf89a0387bdace1a2944aaa58df82f4d487f8d2ddfe09
context_sha256: 53fbf9a5fda27286049c65cba00d951d23979f6d15651f60c62475644fd80329
generated_at: 2026-12-29T05:54:02.196501+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/repo-references.ts

## Purpose
Shared machinery for deciding whether a path cited in a comment or doc still exists in this repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `local/comment-links` ESLint rule (source comments), so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives. Markdown resolves `./relative` tokens through VitePress routing and bare paired-repo tokens, and `.ts` comments have their own rules in `scripts/eslint/comment-links.ts`.

## Key elements
- `ALLOWED`: list of `{ prefix, reason }` entries for paths that legitimately don't exist in a clean checkout. Examples are `tmp/`, `node_modules/`, generated files (`api.generated/`, `asyncapi.generated.ts`), build output (`dist/`, the VitePress dist and cache), `.env`, and optional per-module files such as `service.ts` and `emails.ts`. Each entry carries a reason.
- `allowed(token)`: true if the token ends in a generated suffix (`.generated.ts`, `asyncapi.public.yaml`) or matches an `ALLOWED` prefix. It also accepts the directory itself and any directory on the way to an allowed prefix.
- `NOT_A_PATH`: regex of characters (whitespace, globs, brackets, quotes, `<>`, `…`, and so on) that mark a span as prose, a glob, a type or a command rather than one real path.
- `trackedTargets(root)`: runs `git ls-files` and returns `{ targets, roots }`.
  - `targets` holds every tail of every tracked path, plus every directory and its tails.
  - `roots` holds the real top-level entries.
  - It skips `.2brain/` and files deleted from disk but still listed by git.
- `resolves(targets, token)`: tries the token as written and with extension spellings (`.ts`, `.tsx`, `.js`, `.vue`, `.json`, `.yaml`, `.yml`, `.md`, `/index.ts`, `/index.js`).
- `claimsAPath(roots, token)`: true if the last segment is a filename with a known extension, or the first segment is a real repo root entry. This keeps `text/event-stream` and `try/catch` from being read as paths.
- `readAliases()`: reads `compilerOptions.paths` from `tsconfig.json` (comments stripped, since it is JSONC) into `{ prefix, target }` pairs.
- `throughAliases(aliases, token)`: rewrites an `@alias/…` token to the path it names. It returns the token unchanged if it doesn't start with `@`, and `undefined` for an unclaimed `@scope/name`, which is treated as an npm package. Wildcard aliases match by prefix and bare aliases must match whole. The file continues past this function, and the rest isn't covered here.
- `gitEnvironment`: re-exported from `../git-base`.

## Relationships
- `../git-base`: supplies `gitEnvironment()`, used for the `git ls-files` call and re-exported for callers.
- `../modules-on-disk`: supplies `REPO_ROOT`, used to locate `tsconfig.json`.
- `check-references.ts` and `scripts/eslint/comment-links.ts`: the two documented consumers. Each applies its own policy on top of these primitives.
- `audit-citations.ts`, `code-citations.ts`: sibling docs scripts in the same dependency neighborhood.
- `tests/unit/scripts/docs/repo-references.test.ts`: unit tests for this module.

## Notes
- `ALLOWED` is meant as an argument, not a mute button. A path with no reason to be absent belongs in the findings, not on the list.
- `trackedTargets` precomputes tails into a `Set` so a sweep of thousands of questions costs one hash lookup each, not many `endsWith` comparisons.
- `claimsAPath` tests only the last segment against the filename pattern. A suffix convention like `.visual.cy.ts` is therefore not mistaken for a file.
- New top-level directories need no edit, because `roots` is read from the tree rather than listed.
