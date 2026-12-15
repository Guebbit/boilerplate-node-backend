---
source: tests/unit/scripts/docs/code-citations.test.ts
source_sha256: bea1f404e25929eac2648820238d0f8d3b44b2baf15fc63dd04db0709b04a72d
context_sha256: 79b5cad38463d1cc9ac1859fbf253d09839ec8da64ea8680b210abed58c365ee
generated_at: 2026-12-14T14:10:29.013647+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/code-citations.test.ts

## Purpose
Unit tests for `scripts/docs/code-citations.ts`, which checks that `docs/…` links cited outside `docs/` (in source, tests, README, YAML, etc.) point at real pages and headings. The tests call the same functions `check-references.ts` uses, against throwaway scratch repos created in the OS temp dir.

## Key elements
- **`describe('deadCodeCitations')`** — runs `deadCodeCitations(root, files)` against a scratch git repo. Cases covered:
  - A cited page, or a cited anchor matching one of its headings, is accepted.
  - An anchor that matches no heading is reported.
  - A page named by the `ALLOWED` list is accepted even if the tree lacks it.
  - An untracked page is reported, including when cited from contract YAML.
  - A tracked file deleted from disk is skipped, while a citation of a deleted page is reported.
  - URLs and peer-repo pages (`peer-repo/docs/...`) are ignored.
  - An anchor ends at a template-literal `$`, `{` or `}`.
  - Test files and `./docs/…` README links are swept, with results sorted by file path.
  - A `citation-fixture:` marker exempts a file only when it is on the first line.
- **`track(files)`** — local helper that writes files into the scratch repo, runs `git add .`, and returns the `git ls-files` list. It stages files because `ls-files` reads the index.
- **`describe('anchorlessSeeTags')`** — runs `anchorlessSeeTags(root, files)` against a plain temp directory (no git). Cases covered:
  - Docblock `@see docs/….md` tags with no `#anchor` are reported as `file:line: page`.
  - Anchored tags are left alone.
  - Tags in a `.yaml` file are ignored, purely because of the extension filter.
  - The `./docs/…` form, one-line `/** @see … */` blocks, and tags ending in trailing punctuation (`.`, `,`) are handled, with the punctuation stripped.
  - Files with the `citation-fixture` marker are skipped.
- **`run`** — `promisify(execFile)`, used to run git without blocking.

## Relationships
- `scripts/docs/code-citations.ts` — the module under test (`deadCodeCitations`, `anchorlessSeeTags`).
- `scripts/docs/repo-references.ts` — supplies `gitEnvironment()`, passed as `env` to every git call in the scratch repos.
- `scripts/git-base.ts` — not imported or referenced directly in this file.

## Notes
- The first line, `// citation-fixture: …`, marks this file as a checker input. It is needed because the file is full of `docs/…` strings that would otherwise be flagged as dead citations. The tests confirm the marker only works on the first line.
- The `deadCodeCitations` scratch repo is created with `git init` in `beforeEach` and removed in `afterEach`.
- Because the strings in the test bodies are fixtures, edits to them change what the checker sees. Keep the marker on line one.
