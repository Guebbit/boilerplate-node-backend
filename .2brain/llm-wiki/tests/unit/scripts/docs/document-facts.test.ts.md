---
source: tests/unit/scripts/docs/document-facts.test.ts
source_sha256: a1274512f6bcaab04f6cd235d359b786a74304f8cac1c3338bd1fb93c073594e
context_sha256: c5013ffdd9dc6c621af59dbf605527c89703e9f63678d71ddfab13a5aa9bd7f0
generated_at: 2026-12-14T09:25:14.659096+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/document-facts.test.ts

## Purpose
Unit tests for `scripts/docs/document-facts.ts`, which checks documentation pages for facts they claim: which `npm run` scripts they cite (and whether those exist), and whether each page has valid front matter. The file begins with a `citation-fixture` marker comment saying the `docs/…` strings inside are checker inputs, not real citations.

## Key elements
- **`describe('npmScriptsCited')`** – verifies extraction of script names from inline backticks and fenced code blocks. Each name is returned once, and arguments such as `-- --x` are dropped (`['check', 'gen:api']`). A prose wildcard like `test:*` yields `test`, with the colon dropped.
- **`describe('missingScripts')`** – given pages and a `Set` of known script names, returns findings `{ page, problem }` for cited scripts not in the set. The problem text is ``"`npm run gone` is not a script"``.
- **`page(text, path?)`** – local helper that builds a `{ path, text }` page. The default path is a fixture string under `docs/build/`.
- **`describe('missingFrontMatter')`** – checks that:
  - A page with a known `type` and a non-empty list of known `audience` values passes.
  - A page with no front-matter block is reported as `no front-matter block (type, audience)`.
  - An unknown `type` is reported with a message containing `` `type` must be one of``.
  - A missing, empty or unknown `audience` is reported with a message containing `` `audience` must be a non-empty list``.
  - The home page `docs/index.md` (front matter `layout: home`) is exempt.

## Relationships
- Imports `missingFrontMatter`, `missingScripts` and `npmScriptsCited` from `scripts/docs/document-facts.ts`, the only module under test.
- The other graph neighbors (`check-references.ts`, `code-citations.ts`, `frontend-links-assembly.ts`, `search.ts`, `reencrypt.ts`, `image-store-s3.test.ts`) are not imported or referenced in this file.

## Notes
- Test inputs are inline strings. No filesystem access is involved.
- The `citation-fixture` header comment presumably exists so the docs citation checker skips this file's `docs/…` paths. That is an inference, since the checker's logic is not shown here.
- The `missingScripts` test's title says "either repo", but the test passes a single `Set`. The other repo's scripts are not exercised here.
