---
source: scripts/docs/repo-references.ts
source_sha256: dd3be2f5d84117a39ae6738b12b3e2dba99ffec5ceed08fcc346f665547e6db6
context_sha256: 53fbf9a5fda27286049c65cba00d951d23979f6d15651f60c62475644fd80329
generated_at: 2026-12-14T10:08:10.921714+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/repo-references.ts

## Purpose
Shared machinery for deciding whether a path cited in a comment still exists in the repo. It backs both `check-references.ts` (every `docs/*.md` page) and the `.ts`/`.tsx` half of `local/comment-links` (every source comment), so the two checkers agree on what counts as a real path. Each caller keeps its own policy on top of these primitives: markdown resolves `./relative` tokens against VitePress routing and bare `boilerplate-vue-frontend/...` tokens against the paired repo, while `.ts` comments use neither.

## Key elements
- `ALLOWED`: exemption list of `{ prefix, reason }` for paths that legitimately don't exist in a clean checkout, such as `tmp/`, `node_modules/`, generated files, optional per-module files (`service.ts`, `emails.ts`, ...), build output and `.env`. Each entry must carry a reason.
- `GENERATED_SUFFIXES` (private): a short list of gitignored-output suffixes (generated TypeScript files and the public AsyncAPI YAML), exempt whichever tail of the path is cited.
- `allowed(token)`: true if the token has a generated suffix, or matches an `ALLOWED` prefix. It also accepts the directory itself (`tmp`) and any directory on the way to a prefix.
- `FILENAME` (private): regex for a real filename, meaning a non-empty stem that doesn't start with `.` and a known extension. A dot-led suffix convention (a leading-dot, multi-part suffix) doesn't qualify.
- `NOT_A_PATH`: regex of characters (whitespace, quotes, brackets, globs, `<>`, `…`, and others) that mark a span as prose, a glob, a type, a command or a placeholder rather than one path.
- `trackedTargets(root)`: runs `git ls-files` and returns `{ targets, roots }`. `targets` holds every tail of every tracked path plus every directory and its tails. `roots` holds the top-level entries.
- `SPELLINGS` (private): extension and `/index` suffixes tried for extensionless tokens, so module specifiers like `src/infrastructure/http/request` resolve.
- `resolves(targets, token)`: true if any spelling of the token is in `targets`.
- `claimsAPath(roots, token)`: true if the token is claiming a path in this repo. It must end in a real filename or start with a segment that exists at the repo root, so `text/event-stream` and `try/catch` are ignored.
- `readAliases()`: reads the path aliases from the repo's TypeScript config, stripping `//` comment lines first, and returns `{ prefix, target }` pairs.
- `throughAliases(aliases, token)`: rewrites an `@alias/...` token to the path it names. It returns `undefined` for an unclaimed `@scope/name` (an npm package) and leaves non-`@` tokens unchanged. A wildcard alias matches by prefix and a bare alias must match whole.
- `gitEnvironment`: re-exported from `../git-base`.

## Relationships
- Imports `gitEnvironment` from `scripts/git-base.ts` (also re-exports it) for the `git ls-files` call, and `REPO_ROOT` from `scripts/modules-on-disk.ts` to locate the TypeScript config.
- Consumed by `check-references.ts` for markdown pages and by `scripts/eslint/comment-links.ts` for source comments, per the module doc. The module doc names only those two callers.
- Tested by `tests/unit/scripts/docs/repo-references.test.ts`.

## Notes
- `trackedTargets` skips `.2brain/` so a stale mirror `.md` page can't vouch for a deleted source file. It also drops files that `git ls-files` still lists but that no longer exist on disk.
- Tails are precomputed into a `Set` so the many lookups in a sweep cost one hash each rather than many string comparisons.
- `roots` comes from the file list rather than `targets`, since `targets` holds tails and a nested path such as `src/modules/notes/model.ts` would otherwise make `notes` look top-level.
- `ALLOWED` is meant to be an argument, not a mute button: a path with no reason to be absent belongs in the findings.
- The TypeScript config is read at call time, not copied, so the alias table can't go stale.
