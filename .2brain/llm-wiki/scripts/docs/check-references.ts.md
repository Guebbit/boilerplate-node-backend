---
source: scripts/docs/check-references.ts
source_sha256: 4cabb9ab656369f9a771c8d33b8a9252a7787d791903e13ca0257e3817be6567
context_sha256: b248107425d85fc09d2c72326d2019d10791bb54414f89c5fa847f8d98a32cec
generated_at: 2026-12-14T07:16:07.137735+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/check-references.ts

## Purpose
A CLI (`tsx`, run via `npm run check`) that sweeps the docs pages (`docs/**/*.md`) and verifies that every file path they claim in inline code spans actually exists. `docs:build` only fails on dead links. This script fails on dead factual claims. It also enforces minimum-size floors so a sweep that silently reads nothing can't report a clean tree.

## Key elements
- `MIN_PAGES` (90) / `MIN_REFERENCES` (300): floors set just under current tree size. Raise them as docs grow, never lower them to make a run pass.
- `IGNORE_LINE` (`<!-- doc-paths:ignore -->`): any line containing it is skipped, for deliberately naming an absent path.
- `PEER_DIRECTORY`: the basename of the paired frontend repo's default path. Citations that start with it are resolved against the peer repo.
- `toPath(span)`: normalizes a code span into `{ path, anchor? }`. It drops URLs, `./` and `../` links, HTTP routes (leading `/`), flags, and `$` tokens. It strips a trailing `:locator` and trailing punctuation or slashes, and keeps the `#anchor`.
- `tokenOf(span, aliases, roots)`: runs `toPath`, then `throughAliases`, `claimsAPath` and `allowed`, to produce a `Claim` or nothing.
- `isReal(claim, own, peer, anchorsOf)`: checks that the path resolves. For a peer-prefixed path it checks the peer's tracked files, and skips the check when there is no peer checkout. When an anchor is present on a tracked page, it also requires a matching heading slug.
- `scanPage(markdown, context)`: scans a page line by line and returns `{ tokens, findings }`.
- `brokenLinkAnchors(page, markdown, anchorsOf)`: finds Markdown links with an anchor, both to another page and to the same page, whose anchor has no matching heading. It skips fenced code blocks, external links and non-`.md` targets.
- `anchorPageFor(pages)`: maps every path suffix of each docs page to its full path, so an anchor lookup can go straight from a claim's spelling to the page.
- `scriptNamesIn(directory)`: reads the keys of the `scripts` map in a `package.json`, or returns `[]` if the file is absent.
- `deadScriptFindings(pages, peerRoot)`: uses `missingScripts` to flag `npm run` claims that match no script in this repo or the peer. It is skipped when the peer has no scripts.
- `run()`: orchestrates the sweep and returns the exit code. It:
  - reads aliases;
  - collects tracked targets and roots, adding the `ALLOWED` prefixes' roots;
  - resolves the peer repo, only if it has a `.git`;
  - lists pages with `git ls-files docs`;
  - builds a memoized heading-slug cache (`anchorsOf`);
  - scans every page, accumulating `references` and `findings`.
- `Finding` / `Scan` / `Claim`: small interfaces for results.

## Relationships
- `scripts/docs/repo-references.ts`: supplies the core resolution helpers (`ALLOWED`, `allowed`, `NOT_A_PATH`, `trackedTargets`, `resolves`, `claimsAPath`, `readAliases`, `throughAliases`, `gitEnvironment`).
- `scripts/docs/code-citations.ts`: supplies `headingSlugs` for anchor checks, plus `anchorlessSeeTags` and `deadCodeCitations`.
- `scripts/docs/audit-citations.ts`: supplies `AUDIT_FLOORS`, `belowAuditFloor` and `deadAuditCitations`. It covers the skills and registries under `scripts/audit/`, which this file's sweep does not read.
- `scripts/docs/document-facts.ts`: supplies `missingFrontMatter` and `missingScripts`. The latter is used here. Its unit test is `tests/unit/scripts/docs/document-facts.test.ts`.
- `scripts/pairing/paired-frontend-path.ts`: supplies `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH` for locating the peer repo.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`, imported here as `ROOT`.
- `scripts/git-base.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts`: neighbors in the graph. The visible part of this file shows no direct use of either.

## Notes
- The peer repo half of the check is skipped, not failed, in a bare clone or worktree with no peer checkout. The same goes for the script check.
- Anchor claims are only verified for pages under `docs/**/*.md`. Anchor lookups are deliberately scoped to those pages so that generated `.2brain/llm-wiki/*.md` mirrors can't wrongly resolve a source-file citation.
- Anchors on non-page paths go unchecked.
- The sweep uses `git ls-files`, so only tracked files count as existing. `ALLOWED` entries cover generated roots that git never sees.
- Several imported helpers (`anchorlessSeeTags`, `deadCodeCitations`, `missingFrontMatter`, the audit-floor helpers) are used in the later part of `run()`, which is not visible here.
