---
source: tests/unit/scripts/docs/document-facts.test.ts
generated_at: 2026-12-14T14:10:40.746122+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/document-facts.test.ts

## Purpose
Unit tests for `scripts/docs/document-facts.ts`, which checks the facts a docs page asserts: which `npm run` scripts it cites and whether its front matter is valid. The tests pin down how scripts are extracted, how missing ones are reported, and what counts as valid front matter.

## Key elements
- **`npmScriptsCited` tests**
  - Reads both inline and fenced `npm run` commands and returns each script once, so `check` is deduplicated.
  - Drops script arguments such as `-- --x`.
  - Strips the colon from a prose wildcard: `` `npm run test:*` `` yields `test`.
- **`missingScripts` tests**
  - Takes pages (`{ path, text }`) and a `Set` of defined script names.
  - Returns findings shaped `{ page, problem }`, for example `` `npm run gone` is not a script ``.
  - The test title says a script defined in either repo is accepted, but the set is passed in by the caller.
- **`page(text, path = 'docs/build/a.md')`**: a local helper that builds a page fixture.
- **`missingFrontMatter` tests**
  - Accepts a page with a known `type` and a non-empty known `audience`.
  - Reports a page with no front-matter block: `no front-matter block (type, audience)`.
  - Reports an unknown `type` with a message containing `` `type` must be one of ``.
  - Reports a missing, empty, or unknown `audience` with a message containing `` `audience` must be a non-empty list ``.
  - Ignores the home page `docs/index.md`, even though its front matter is only `layout: home`.

## Relationships
- Imports `missingFrontMatter`, `missingScripts` and `npmScriptsCited` from `scripts/docs/document-facts.ts`, the only module it exercises directly.
- Several other files are listed as graph neighbors, including `scripts/docs/check-references.ts` and `scripts/docs/code-citations.ts`. This file does not import them. Its first-line comment says the `docs/…` strings in it are checker inputs, not citations, which keeps the citation-checking scripts from treating them as real references.

## Notes
- The `// citation-fixture:` header comment marks this file as one whose `docs/…` strings are test data. Keep it if the file is edited.
- Tests use pure in-memory fixtures. They do no filesystem access and do not read `package.json`.
- The `audience` test loops over three bad inputs (missing, `[]`, `[dev]`) and expects the same error message for all of them.
