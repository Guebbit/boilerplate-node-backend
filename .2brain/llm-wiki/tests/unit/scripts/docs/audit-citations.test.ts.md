---
source: tests/unit/scripts/docs/audit-citations.test.ts
source_sha256: 163ac4a2e1ce15d857b9bb6e6a279d8e03fc9d6c3257b1defff5fd1d53da2ce6
context_sha256: 4493f3630716e6b8a9ad82a3437e0a760bddeb572c303183a8eef15eafed1231
generated_at: 2026-12-14T14:10:21.384534+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/audit-citations.test.ts

## Purpose
Unit tests for `scripts/docs/audit-citations.ts`. They pin down how the audit finds file-path citations in audit skills and registries (Markdown and YAML) and checks them against the files a tier carries. They also cover the minimum-size guard that stops an empty sweep from passing.

## Key elements
- **`context` fixture**: a fake tier with a path alias (`@modules/` → `src/modules/`), roots `src`/`docs`, an `own` set (`src/kernel/registry.ts`, the `notes` module and its `model.ts`, each in suffix spellings), a `peer` set for the paired frontend (an app entry file and its suffix spellings), and `peerDirectory: 'boilerplate-vue-frontend'`.
- **`deadAuditCitations` tests**: assert the `{ citations, dead }` result.
  - Brace sets such as `{registry,gone}` are expanded and each spelling is checked.
  - The tier-parity registry YAML (under `scripts/audit/tier-parity/`) is never read.
  - **Markdown**: only inline code spans count, and fenced blocks are ignored. Paths resolve by suffix, so a shortened spelling of a live path (e.g. the `notes` module's `model.ts` without the `src/modules/` prefix) is live. Bare names, globs, URLs, HTTP routes and flags are not claimed. `path:line` and `path#anchor` locators check the file part. A `boilerplate-vue-frontend/…` path resolves in the peer and is reported as `frontend <path>`. It is counted but not reported dead when `peer` is undefined.
  - **YAML**: every token is read, and tokens under a `frontend:` block resolve in the peer. Without a peer, that block goes unchecked and the rest is unchanged.
  - **Missing module**: a path under a module the tier lacks is skipped when its line says "on a tier that has the `<module>` module". The backticks are optional, so it works in YAML comments. The path is still reported if the line names a different module or has no such phrase, and paths under a module the tier does have are still checked. For frontend paths, the module is looked up in the peer set.
  - An empty file list returns `{ citations: 0, dead: [] }`.
- **`belowAuditFloor` tests**: it returns `true` if either the file count or the citation count is 0. The tests use `(19, 0)` and `(0, 559)` for this. It returns `false` for `(19, 559)`, described as what the smallest tier holds.

## Relationships
Imports `deadAuditCitations` and `belowAuditFloor` from `scripts/docs/audit-citations.ts`, which is the only module under test. The file's header comment restates that module's rules for what is read, checked and skipped.

## Notes
- Results list dead citations as `<file>: <path>`, with a `frontend ` prefix for peer-resolved paths, in the order they appear in the file.
- The `belowAuditFloor` values (19 files, 559 citations) reflect the smallest tier's current size. The tests don't say where the real thresholds come from.
