---
source: scripts/docs/repo-references.ts
source_sha256: dd3be2f5d84117a39ae6738b12b3e2dba99ffec5ceed08fcc346f665547e6db6
context_sha256: 53fbf9a5fda27286049c65cba00d951d23979f6d15651f60c62475644fd80329
generated_at: 2026-12-24T23:21:50.516632+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/repo-references.ts

## Purpose
Shared machinery for deciding whether a path cited in a comment or doc still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of the `comment-links` lint rule, so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives. Markdown handles `./relative` tokens (VitePress routing) and bare paired-repo tokens, and the lint rule handles its own cases.

## Key elements
- `ALLOWED`: a list of `{ prefix, reason }` entries for paths that legitimately don't exist in a clean checkout. Examples are `tmp/`, `node_modules/`, generated files, gitignored outputs, optional per-module files (a single-file service, a mail builder, a presenters file), and tier-dependent docs. Each entry must carry a reason.
- `GENERATED_SUFFIXES` (private): the suffixes `.generated.ts` and `asyncapi.public.yaml`. These are exempt wherever they appear at the end of a path.
- `allowed(token)`: true if the token has a generated suffix, or matches an `ALLOWED` prefix. It matches the directory itself, anything under it, and any directory leading to it.
- `NOT_A_PATH`: a regex for characters that mark a span as prose, a glob, a type or a command. These include whitespace, quotes, brackets, `*`, `<>`, `…` and backticks.
- `trackedTargets(root)`: runs `git ls-files` and returns `{ targets, roots }`.
  - `targets` holds every tail of every tracked path and of every directory on the way to one.
  - `roots` holds the real top-level names.
  - It skips `.2brain/` mirrors and files deleted from disk but not yet staged.
  - It is precomputed so each lookup is a single set hit.
- `SPELLINGS` (private) and `resolves(targets, token)`: try a token as-is and with extensions (`.ts`, `.tsx`, `.js`, `.vue`, `.json`, `.yaml`, `.yml`, `.md`) or an `index.ts`/`index.js` file inside it. This lets module specifiers resolve.
- `claimsAPath(roots, token)`: true only if the last segment looks like a filename (`FILENAME` regex) or the first segment is a real root directory. This keeps `text/event-stream` and `try/catch` from being treated as paths.
- `readAliases()`: reads `compilerOptions.paths` from the repo's `tsconfig.json`, stripping `//` comment lines first because the file is JSONC. It returns `{ prefix, target }` pairs.
- `throughAliases(aliases, token)`: rewrites an `@alias/…` token to the real path it names. It returns `undefined` for unclaimed `@scope/name` tokens, which are npm packages. Tokens not starting with `@` pass through unchanged. The rest of the function is cut off in the source I was given.
- `gitEnvironment`: re-exported from `../git-base`.

## Relationships
- Imports `gitEnvironment` from `scripts/git-base.ts` (and re-exports it) for the `git ls-files` call.
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to locate the repo's `tsconfig.json`.
- Consumed by `scripts/docs/check-references.ts` (markdown pages) and `scripts/eslint/comment-links.ts` (source comments), per the module header.
- `scripts/docs/code-citations.ts` and `scripts/docs/audit-citations.ts` sit alongside it in the dependency graph as related citation tooling. I can't see their imports here, so the exact usage is unconfirmed.
- Tested by `tests/unit/scripts/docs/repo-references.test.ts`. `code-citations.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are also graph neighbors.

## Notes
- `ALLOWED` is meant to be an argument, not a mute button. A path with no reason to be absent should be reported as a finding.
- `ALLOWED` matching is by prefix. Many entries are bare filenames rather than full paths, so they exempt any token that starts with that name.
- `trackedTargets` excludes `.2brain/` so a stale mirror `.md` page can't vouch for a deleted source file.
- `roots` is built from the file list, not from `targets`, because `targets` contains tails, and a nested path like `notes/model.ts` would otherwise make `notes` look top-level.
- A dot-led suffix convention (such as a `.visual.cy.ts`-style test suffix) is deliberately not treated as a filename, because `FILENAME` is anchored on the last segment and requires a stem that doesn't start with `.`.
