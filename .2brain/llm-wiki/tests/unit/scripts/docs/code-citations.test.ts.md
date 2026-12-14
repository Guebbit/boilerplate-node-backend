---
source: tests/unit/scripts/docs/code-citations.test.ts
source_sha256: bea1f404e25929eac2648820238d0f8d3b44b2baf15fc63dd04db0709b04a72d
context_sha256: 79b5cad38463d1cc9ac1859fbf253d09839ec8da64ea8680b210abed58c365ee
generated_at: 2026-12-14T09:25:03.603577+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/code-citations.test.ts

## Purpose
Unit tests for `scripts/docs/code-citations.ts`, which finds `docs/…` links cited outside `docs/` (in source, tests, README, YAML, etc.) that point at missing pages or anchors, plus `@see` tags lacking an anchor. The tests call the same functions `check-references.ts` calls, against scratch repos in temp directories.

## Key elements
- **`describe('deadCodeCitations')`** — exercises `deadCodeCitations(root, files)`, which returns sorted strings of the form `<citing file>: <cited page>#<anchor>`. Cases cover:
  - A cited page and a cited anchor matching a heading are accepted.
  - An anchor no heading answers to is reported.
  - A page named by the `ALLOWED` list is accepted even though it is not in the tree.
  - Untracked pages are reported, including in contract YAML.
  - Tracked files deleted from disk are skipped, while citations of a deleted page are reported.
  - URLs and peer-repo pages (`peer-repo/docs/...`) are ignored.
  - An anchor ends at a template-literal `$`, `{` or `}`.
  - Test files and `./docs/…` README links are scanned.
- **`describe('anchorlessSeeTags')`** — exercises `anchorlessSeeTags(root, files)`, which returns `<file>:<line>: <cited page>` for docblock `@see` tags with no `#anchor`. Cases cover:
  - Anchored tags and YAML files are left alone.
  - The `./docs/…` form, one-line blocks and trailing punctuation (`.`, `,`) are handled.
  - Anchored tags ending in punctuation are not reported.
- **`track(files)`** — helper in the first suite. It writes files into the scratch repo, runs `git add .`, and returns the `git ls-files` list. This is needed because `ls-files` reads the index.
- **`run`** — a promisified `execFile`.

## Relationships
- **`scripts/docs/code-citations.ts`** — the module under test (`deadCodeCitations`, `anchorlessSeeTags`).
- **`scripts/docs/repo-references.ts`** — supplies `gitEnvironment()`, used as the `env` for every `git` call so the scratch repo is set up cleanly.
- **`scripts/git-base.ts`** — not imported here, and nothing in this file shows an interaction with it.

## Notes
- The first line, `// citation-fixture: …`, marks this file as a fixture. The checker skips such files, because the `docs/…` strings here are inputs, not real citations.
- The marker only works on the first line. A marker past line one, or in a `src`/`tests` file with a dead citation after it, is still reported (see the "still reports" test). A file whose first line carries it is skipped by both checks.
- `deadCodeCitations` tests use a real `git init` repo in `os.tmpdir()`. `anchorlessSeeTags` tests only create plain directories, with no git. Both clean up in `afterEach`.
- The "accepts a cited page..." test uses an em-dash heading and anchor, showing that anchors are matched against headings with the em-dash preserved.
- In the `@see` test, the YAML file is skipped only because of the extension filter.
