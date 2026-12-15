---
source: scripts/docs/check-references.ts
source_sha256: 4cabb9ab656369f9a771c8d33b8a9252a7787d791903e13ca0257e3817be6567
context_sha256: b248107425d85fc09d2c72326d2019d10791bb54414f89c5fa847f8d98a32cec
generated_at: 2026-12-14T10:05:39.536751+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/check-references.ts

## Purpose
A CLI (`tsx`, run via `npm run check`) that sweeps the docs pages (`docs/**/*.md`) and verifies every file path they claim in inline code spans actually exists in the repo. `docs:build` only rejects dead links; this rejects dead facts. It enforces minimum-size floors so a sweep that silently reads nothing cannot report a clean tree.

## Key elements
- `MIN_PAGES` (90) / `MIN_REFERENCES` (300): floors set just under current tree size. They should be raised as docs grow and never lowered to make a run pass.
- `IGNORE_LINE` (`<!-- doc-paths:ignore -->`): a line containing it is skipped, for deliberately naming an absent path.
- `PEER_DIRECTORY`: basename of the default paired frontend path. Citations starting with `<peer>/` are resolved against the peer repo.
- `toPath(span)`: normalizes a code span into a path plus optional `#anchor`. It strips `:42` or `:fn` locators, trailing punctuation and trailing slashes. It rejects URLs, `./` and `../` relative paths, HTTP routes starting with `/`, and spans matching `NOT_A_PATH`.
- `tokenOf(span, aliases, roots)`: runs `toPath`, then applies alias rewriting, `claimsAPath` and `allowed`, and returns a `Claim` or nothing.
- `isReal(claim, own, peer, anchorsOf)`: checks that the file exists. For a `.md` page in this repo with an anchor, it also checks that a heading slug matches. Peer paths are skipped when there is no peer checkout. Anchors on non-page files go unchecked.
- `scanPage(markdown, context)`: goes line by line over a page's backtick spans and returns `{ tokens, findings }`.
- `brokenLinkAnchors(page, markdown, anchorsOf)`: finds Markdown links of the form `[text](<page>#anchor)` and `[text](#anchor)` whose anchor matches no heading in the target page. It ignores fenced code blocks, external links and non-`.md` targets.
- `anchorPageFor(pages)`: maps every path suffix of each docs page to its full path, so a claim's spelling can be traced to its page.
- `scriptNamesIn(dir)` / `deadScriptFindings(pages, peerRoot)`: collect `package.json` script names from this repo and the peer, then report `npm run` claims that no script answers to via `missingScripts`. This is skipped when the peer has no scripts or is absent.
- `run()`: orchestrates the sweep and returns the exit code. It builds aliases, tracked targets and roots, and detects the peer checkout by the presence of `.git`. It lists docs via `git ls-files docs`, memoizes heading slugs per page, and scans each page, accumulating `Finding`s (`{ page, token }`) and a reference count. The visible part of the file ends partway through `run()`.

## Relationships
- `scripts/docs/repo-references.ts`: supplies the core resolution helpers and data (`ALLOWED`, `allowed`, `NOT_A_PATH`, `trackedTargets`, `resolves`, `claimsAPath`, `readAliases`, `throughAliases`, `gitEnvironment`).
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used here as `ROOT`.
- `scripts/pairing/paired-frontend-path.ts`: provides `resolveFrontendPath` and `DEFAULT_FRONTEND_PATH` for locating the peer repo.
- `scripts/docs/audit-citations.ts`: provides `AUDIT_FLOORS`, `belowAuditFloor` and `deadAuditCitations`. It sweeps the audit skills and registries under `scripts/audit/`.
- `scripts/docs/code-citations.ts`: provides `anchorlessSeeTags`, `deadCodeCitations` and `headingSlugs`. `headingSlugs` is used for anchor checking.
- `scripts/docs/document-facts.ts`: provides `missingFrontMatter` and `missingScripts`. `missingScripts` is used in the dead-script check, and a unit test covers `document-facts`.
- `scripts/git-base.ts` and the `waves.test.ts` mutation test are listed as graph neighbors, but no interaction is visible in the shown portion of the file.

## Notes
- `anchorPageFor` is deliberately scoped to `docs/**/*.md`, not every tracked `.md` file. Otherwise the generated `.2brain/llm-wiki/<source>.md` mirror files would capture citations to source files that carry an anchor and wrongly check their anchors.
- A missing peer checkout (a bare clone or worktree) skips the cross-repo checks rather than failing.
- The file header's `@see` tag points to a documentation-style page in the docs build section for what is swept and why.
