---
source: tests/unit/scripts/docs/audit-citations.test.ts
source_sha256: 017dbf2e7c8977f8dc89ebe831a228d1ebe6fb6e80580643460ecda908329045
context_sha256: 4493f3630716e6b8a9ad82a3437e0a760bddeb572c303183a8eef15eafed1231
generated_at: 2026-12-24T04:38:32.547025+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/audit-citations.test.ts

## Purpose
Unit tests for `scripts/docs/audit-citations.ts`, which checks that file paths cited in audit skills (Markdown) and registries (YAML) point to files that exist in the tier carrying them. The tests build a small in-memory "tier" context and assert on the citation counts and dead-citation reports that come back.

## Key elements
- **`context` fixture**: a fake tier with one alias (`@modules/` → `src/modules/`), roots `src` and `docs`, an `own` set of known paths (`src/kernel/registry.ts` and the `notes` module, each with its suffix spellings), a `peer` set for the paired frontend (a single app entry, with its suffix spellings), and `peerDirectory: 'boilerplate-vue-frontend'`.
- **`deadAuditCitations` tests**: cover the behaviours below. Results have the shape `{ citations, dead }`, and each `dead` entry reads `file: path`. Frontend misses read `file: frontend path`.
  - **Brace expansion**: `{registry,gone}` expands to each spelling, and each is checked.
  - **Markdown**:
    - Only inline code spans count. Fenced blocks are ignored.
    - Paths resolve by suffix, so a shortened spelling of a known path (such as the `notes` module's `model.ts` under `notes/`) is live.
    - `path:line` and `path#anchor` locators check only the file part.
    - Bare names, globs, URLs, HTTP routes and `--flag` forms claim nothing.
    - A `boilerplate-vue-frontend/...` path is resolved in the peer set. It is counted but not reported dead when there is no peer checkout.
  - **YAML**: every token is read. Tokens under a `frontend:` block resolve in the peer. Without a peer, that block goes unchecked and the rest is checked as before.
  - **Modules the tier lacks**: a path under a missing module is skipped when its line says "on a tier that has the `<module>` module". The backticks are optional, so this also works in YAML comments.
    - The path is still reported if the phrase is absent, if it names a different module, or if the module is one the tier does have.
    - For a frontend path, the module is looked up in the peer set.
- **`belowAuditFloor(files, citations)` tests**: it returns true if either count is 0 (for example `(19, 0)` or `(0, 559)`). It returns false for `(19, 559)`, described as what the smallest tier holds.
- **Empty input**: `deadAuditCitations([], context)` returns `{ citations: 0, dead: [] }`.

## Relationships
- Imports `belowAuditFloor` and `deadAuditCitations` from `scripts/docs/audit-citations.ts` and exercises both. It does not touch the filesystem. All inputs are passed in as `{ path, text }` entries plus the `context` object.

## Notes
- The floor test names the thresholds the sweep is meant to refuse below. The visible values suggest a minimum of about 19 audit files and 559 citations, though only those boundary cases are tested.
- A skipped module-gated path still counts as a citation. The test expects `citations: 1` with no dead entries.
