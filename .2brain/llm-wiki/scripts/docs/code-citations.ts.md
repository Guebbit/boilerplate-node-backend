---
source: scripts/docs/code-citations.ts
source_sha256: dd478d981e7095219ec258b5fd86fe5063a32503e3554c63fa0072936ed9e569
context_sha256: ec1f9b3cb96c079728d5483939599e2b2ff7673f2475eb1ab37b80d8d22982f1
generated_at: 2026-12-14T10:05:54.908260+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/code-citations.ts

## Purpose

Finds dead `docs/…` links cited from files *outside* `docs/` (source, tests, scripts, configs, root docs, YAML, `.env-example`). It resolves citations the way `check-references.ts` does for a page's own links: the cited page must be a tracked file, and any `#anchor` must match a heading in that page. It does not judge wording, coverage or citation counts.

## Key elements

- `headingSlugs(markdown)`: returns the set of anchors a page's headings produce. It uses VitePress's `slugify` from `@mdit-vue/shared` and de-duplicates repeats with `-1`/`-2` suffixes. It honors explicit `{#custom-id}`, strips link targets, backticks and emphasis from heading text, and ignores `#` lines inside fenced blocks.
- `deadCodeCitations(root, files)`: scans every citing file for `docs/….md[#anchor]` matches. It returns one `file: citation` line per dead link, in file order. Page heading slugs are parsed once per page and cached.
- `anchorlessSeeTags(root, files)`: for `.js`/`.ts`/`.cjs`/`.mjs`/`.cts`/`.mts` files only, returns `file:line: page` for each docblock `@see docs/<page>.md` that has no `#anchor`.
- `CITATION` (internal): the regex for a citation. Its lookbehind rejects a match glued to a longer path or a URL.
- `isCitingFile` (internal): decides which tracked files are scanned.
- `citingText` (internal): reads a file's text, or returns `undefined` if the file is skipped.
- `FIXTURE_MARKER` (internal): `// citation-fixture:`.

## Relationships

- `repo-references.ts`: supplies `allowed(page)`. A page on the `ALLOWED` list (for instance one a tier branch does not carry) is never reported as dead.
- `check-references.ts`: the resolution rules mirror it, per the module docblock. The file has no import of it.
- `tests/unit/scripts/docs/code-citations.test.ts`: the unit tests for this module.
- `tests/unit/scripts/docs/document-facts.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts`: listed as graph neighbors. The file content shows no details of how they interact with this module.

## Notes

- Scanned files: those under `src/`, `scripts/`, `scenarios/`, `tests/`, `docker/` or `.claude/`; root-level `.md`/`.js`/`.ts`/`.cjs`/`.mjs`/`.cts`/`.mts` files; any `.yaml`/`.yml`; and `.env-example`, `.gitignore`, `.gitattributes`. Anything under `docs/` or `.2brain/` is excluded.
- Skipped citations: URLs, `../`-relative paths, and a peer repo's `<dir>/docs/…` (via the lookbehind).
- A test file whose text starts with `// citation-fixture:` opts out entirely. The marker is honored only under `tests/`. In `src/` it is just a comment and the file's citations still count.
- Files that `git ls-files` still lists but that are deleted from the working tree are skipped. A deleted page also does not count as a valid target.
- Trailing sentence punctuation (`.:!?`) is stripped from an anchor before lookup, and the anchor is URI-decoded before comparison.
- The `ANCHORLESS_SEE` check matches `@see` on its own ` * ` line or inside a one-line `/** … */`. It does not cover YAML or `.env-example`, which use the prose `# See:` form.
