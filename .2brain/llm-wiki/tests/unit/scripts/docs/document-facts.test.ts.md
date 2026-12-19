---
source: tests/unit/scripts/docs/document-facts.test.ts
source_sha256: a1274512f6bcaab04f6cd235d359b786a74304f8cac1c3338bd1fb93c073594e
context_sha256: 7c4392396a045525bd70779e5f3ba7b2459c3c5c7c93fdd1eea86e0070deb807
generated_at: 2026-12-19T06:37:58.009249+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/document-facts.test.ts

## Purpose
Unit tests for `scripts/docs/document-facts.ts`. They check which `npm run` claims a docs page makes and which of them fail, and whether a docs page has valid front matter (`type`, `audience`).

## Key elements
- **`npmScriptsCited` tests**: commands are read from inline code and fenced blocks, and each script is returned once. A prose wildcard such as `npm run test:*` drops its trailing colon and gives `test`.
- **`missingScripts` tests**: given pages and a `Set` of defined script names, it returns `{ page, problem }` findings. The problem text is ``` `npm run gone` is not a script ```.
- **`page(text, path?)` helper**: builds a `{ path, text }` page. The default path is a made-up markdown path under a `docs/build` directory (fixture input only).
- **`missingFrontMatter` tests**:
  - A valid page has a known `type` and a non-empty, known `audience` list, and produces no findings.
  - A page with no front-matter block gives `no front-matter block (type, audience)`.
  - An unknown `type` gives a problem containing ``` `type` must be one of ```.
  - A missing, empty, or unknown `audience` gives a problem containing ``` `audience` must be a non-empty list ```.
  - The home page `docs/index.md` (`layout: home`) is exempt.

## Relationships
- Imports `missingFrontMatter`, `missingScripts`, and `npmScriptsCited` from `scripts/docs/document-facts.ts`, which is the only module under test.
- The other graph neighbors (`check-references.ts`, `code-citations.ts`, `frontend-links-assembly.ts`, and the `src/...` and `image-store-s3` test files) are not imported or used directly in this file.

## Notes
- The first-line `citation-fixture` comment marks the `docs/…` strings in this file as checker inputs, not real citations. This keeps the repo's docs citation checker from treating them as references.
- Tests use `describe`, `it`, and `expect` as globals, with no imports. The test runner is not named in this file.
