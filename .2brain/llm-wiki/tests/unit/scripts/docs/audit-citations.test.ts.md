---
source: tests/unit/scripts/docs/audit-citations.test.ts
source_sha256: 163ac4a2e1ce15d857b9bb6e6a279d8e03fc9d6c3257b1defff5fd1d53da2ce6
context_sha256: 4493f3630716e6b8a9ad82a3437e0a760bddeb572c303183a8eef15eafed1231
generated_at: 2026-12-14T09:24:49.033583+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/audit-citations.test.ts

## Purpose
Unit tests for `scripts/docs/audit-citations.ts`. They pin down how audit skills and registries (Markdown and YAML) cite file paths, and how those citations are resolved against the files a given tier carries. The tests also cover when a citation is skipped rather than reported as dead.

## Key elements
- **`context` fixture**: a fake tier with an alias (`@modules/` → `src/modules/`) and roots `src`/`docs`. Its `own` set holds `src/kernel/registry.ts` and the `notes` module, each in prefix-stripped spellings. Its `peer` set is a paired frontend with an app entry file, and `peerDirectory` is `boilerplate-vue-frontend`.
- **`deadAuditCitations` tests**:
  - Brace expansion (`{registry,gone}`) checks each spelling separately.
  - The tier-parity registry (`scripts/audit/tier-parity/tier-parity.yaml`) is not read.
  - Empty input gives `{ citations: 0, dead: [] }`.
- **Markdown cases**:
  - Only inline code spans count; fenced blocks are ignored.
  - Paths resolve by suffix, as a docs page does (a shortened path under the `notes` module resolves).
  - Bare names, globs, URLs, HTTP routes and flags claim nothing.
  - `path:line` and `path#anchor` locators check the file part.
  - A `boilerplate-vue-frontend/...` path resolves in the peer set, and the dead report is prefixed `frontend`.
  - With no peer, such a path is counted but not reported.
- **YAML cases**:
  - Every token is read.
  - A `frontend:` block resolves against the peer, and dead entries are reported as `frontend <path>`.
  - Without a peer, the frontend block goes unchecked while the other entries are still checked.
- **Missing-module cases**:
  - A path under a module the tier lacks is skipped when its line says "on a tier that has the `<module>` module". This also works in YAML comments without backticks.
  - It is still reported if the line doesn't say so or names a different module.
  - It is still checked if the tier does have the module.
  - For a frontend block, the module is looked up in the peer set.
- **`belowAuditFloor` tests**: returns true if either the file count or the citation count is 0 (e.g. `(19, 0)`, `(0, 559)`). It returns false for `(19, 559)`, which is what the smallest tier holds.

## Relationships
Imports `deadAuditCitations` and `belowAuditFloor` from `scripts/docs/audit-citations.ts`. That is the only module under test, and it is exercised purely through its public API with in-memory `{ path, text }` files and a hand-built context.

## Notes
- Result shape is `{ citations, dead }`. Dead entries are formatted `"<file>: <path>"`, or `"<file>: frontend <path>"` for the peer.
- The `belowAuditFloor` values 19 and 559 look like the actual minimum file and citation counts of the smallest tier. This is an inference, not stated beyond the test titles.
- `describe('belowAuditFloor')` is nested inside the `deadAuditCitations` describe block.
