---
source: scripts/docs/audit-citations.ts
source_sha256: 0da594cc0bc38048e97604e5ed3ad3aa4f7ebbb0b3efd6cc4fcd95445dff8d7c
context_sha256: 70e6cab17d12a790075d80239fe47db9873ccc37c601259eefbc607de0972a67
generated_at: 2026-12-14T07:15:45.497332+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/audit-citations.ts

## Purpose
Audits the repo paths cited in `scripts/audit/**` skills (markdown) and registries (YAML), and reports citations that point at nothing on the current tier. It is the audit half of `check-references.ts`. Paths under a YAML `frontend:` key, or spelled `<frontend directory>/…`, are resolved against the paired frontend instead (and skipped if there is none).

## Key elements
- `deadAuditCitations(files, context)`: the main entry point. Runs every audit file through the per-file scan, except the tier-parity registry, and returns `{ citations, dead }`.
- `belowAuditFloor(files, citations)`: true when fewer than 18 audit files or 500 citations were read, so a sweep that stops reading anything cannot pass as clean.
- `AUDIT_FLOORS`: the `"18/500"` string used in the refusal message.
- `AuditFile`, `AuditCitations`, `AuditContext`: the exported types.
  - `AuditFile` has a path and the file's text.
  - `AuditCitations` has the claim count plus `file: path` strings for the dead ones.
  - `AuditContext` holds tsconfig aliases, repo roots, the `own` and `peer` path-tail sets, and `peerDirectory`.
- Internal helpers:
  - `spansOf`: takes inline-code spans in markdown, or whitespace/punctuation-split tokens in YAML.
  - `expandBraces`: recursively expands `{a,b}` sets into one span per spelling.
  - `claimedPath`: filters out non-paths and normalizes the rest. It drops URLs, spans starting with `/` or `.`, and bare names without `/`. It strips `#anchor`, `:line`, and trailing punctuation or slashes. It then applies the alias, root and allow-list checks.
  - `saysTierHas`: matches "on a tier that has the `<module>` module".
  - `unresolved`: decides which tree to check and returns a finding string if the path does not resolve.
  - `deadInFile`: walks lines, skips markdown fences, and tracks YAML `frontend:` indentation blocks.

## Relationships
- Imports `allowed`, `claimsAPath`, `NOT_A_PATH`, `resolves` and `throughAliases` from `repo-references.ts`. That file supplies the shared path-resolution and filtering primitives.
- Is the audit half of `check-references.ts`, which supplies the files and context and applies the floor.
- Is covered by `tests/unit/scripts/docs/audit-citations.test.ts`.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor. The file itself shows no direct interaction with it.

## Notes
- Skipped on purpose:
  - Fenced blocks in markdown.
  - `docs/…#anchor` citations (`code-citations.ts` covers those).
  - Globs.
  - Bare file names.
  - The tier-parity registry (`scripts/audit/tier-parity/tier-parity.yaml`), which lists other tiers' files deliberately.
- A `src/modules/<m>/…` path is excused only when this tier lacks module `<m>` **and** the line says "on a tier that has the `<m>` module" (backticks optional, case-insensitive).
- A frontend-scoped path with no paired frontend checked out is skipped silently, not reported as dead.
- `citations` counts every claim, resolved or not, so the floor check sees all of them.
