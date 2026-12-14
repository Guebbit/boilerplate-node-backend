---
source: scripts/docs/code-citations.ts
source_sha256: dd478d981e7095219ec258b5fd86fe5063a32503e3554c63fa0072936ed9e569
context_sha256: ec1f9b3cb96c079728d5483939599e2b2ff7673f2475eb1ab37b80d8d22982f1
generated_at: 2026-12-14T07:16:15.374276+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/code-citations.ts

## Purpose
Finds dead `docs/…` links cited *outside* `docs/` — in source, tests, scripts, configs, root docs, YAML and `.env-example`. It resolves citations the way `check-references.ts` resolves a page's own citations. It checks that the cited page is tracked and that any `#anchor` is a heading of that page. It does not judge wording, coverage or citation count.

## Key elements
- `headingSlugs(markdown)` — returns the set of anchors a page's headings produce. It uses VitePress's `slugify` from `@mdit-vue/shared` over the heading's plain text, with link targets, backticks and `*` stripped. Repeated headings get `-1`/`-2` suffixes, and an explicit `{#custom-id}` overrides the slug. Headings inside fenced blocks (``` or ~~~) are ignored.
- `deadCodeCitations(root, files)` — returns one `file: citation` line per dead link, in file order. A citation is dead when the page is not a tracked `docs/*.md` file that exists on disk, or when its anchor is not among the page's slugs. Slugs are parsed once per page and cached.
- `anchorlessSeeTags(root, files)` — returns `file:line: page` entries for docblock `@see docs/<page>.md` tags with no `#anchor`. It covers only `.js`/`.ts`/`.cjs`/`.mjs`/`.cts`/`.mts` files.
- `CITATION` (private regex) — matches `docs/<path>.md` with an optional `#anchor`. A negative lookbehind keeps it from matching inside URLs, `../` paths or a peer repo's `<dir>/docs/…`.
- `isCitingFile` / `citingText` (private) — decide which tracked files are scanned and read their text.
- `FIXTURE_MARKER` (`// citation-fixture:`) — a first-line marker that lets a test file opt out of scanning.

## Relationships
- `repo-references.ts` — supplies `allowed(page)`. A dead citation is dropped if that list names the page, for example a page a tier branch does not carry.
- `check-references.ts` — the file whose resolution rules this one mirrors. The header names it as the reference behaviour, and no import is visible here.
- `tests/unit/scripts/docs/code-citations.test.ts` — the unit test for this module.
- `tests/unit/scripts/docs/document-facts.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` — linked to this file in the graph. The file content shows no direct interaction with either.

## Notes
- Scanned files are `src/`, `scripts/`, `scenarios/`, `tests/`, `docker/` and `.claude/`. Root-level `.md`/`.js`/`.ts` files (and their `.cjs`/`.mjs`/`.cts`/`.mts` variants), any `.yml`/`.yaml`, and `.env-example`, `.gitignore` and `.gitattributes` are also scanned. Everything under `docs/` and `.2brain/` is excluded.
- Only files under `tests/` can opt out with the fixture marker. In `src/` the marker is just a comment and its citations still count.
- Files that `git ls-files` still lists but that are deleted from the tree are skipped, and deleted pages are not valid targets.
- Trailing sentence punctuation (`.:!?`) is stripped from an anchor before lookup, and the anchor is URL-decoded before comparison.
- `anchorlessSeeTags` also skips fixture-marked test files, since it reads files through `citingText`. It does not scan YAML or `.env-example`, which use the prose `# See:` form.
