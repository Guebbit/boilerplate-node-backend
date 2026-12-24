---
source: scripts/docs/audit-citations.ts
source_sha256: 82dfbb87e8cb4d90d73e029ba63bc733e762cc90cbf0a7f88a484c614c94de8f
context_sha256: 70e6cab17d12a790075d80239fe47db9873ccc37c601259eefbc607de0972a67
generated_at: 2026-12-24T04:17:22.558006+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/audit-citations.ts

## Purpose
Checks that repo paths cited in a tier's audit skills (markdown) and registries (YAML) under `scripts/audit/**` actually exist. It is the audit half of `check-references.ts`. It resolves each cited path against this tier's tree, or against the paired frontend's tree when the citation targets the frontend. It returns the number of claims read and the dead ones.

## Key elements
- `deadAuditCitations(files, context)`: the entry point. It runs the per-file check on every `AuditFile` and returns `{ citations, dead }`, with dead entries formatted `file: path` in file order.
- `belowAuditFloor(files, citations)`: returns true when fewer than 18 audit files or fewer than 500 citations were read. This stops a sweep that reads nothing from reporting a clean tree.
- `AUDIT_FLOORS`: the `"18/500"` string used in the refusal message.
- Types:
  - `AuditFile`: `{ path, text }`, where the path ends `.md` or `.yaml`.
  - `AuditCitations`: `{ citations, dead }`.
  - `AuditContext`: `{ aliases, roots, own, peer, peerDirectory }`. `peer` is `undefined` when the frontend isn't checked out.
- Internal helpers:
  - `spansOf`: takes backtick spans in markdown and whitespace/punctuation-split tokens in YAML.
  - `expandBraces`: recursively expands `{a,b}` sets.
  - `claimedPath`: filters out non-paths and normalizes the rest. It drops URLs, routes, flags, globs, spans starting with `/` or `.`, and bare names with no `/`. It strips `#anchor`, `:line`, and trailing punctuation or slashes, then maps the span through path aliases.
  - `saysTierHas`: tests for the phrase "on a tier that has the `<module>` module".
  - `unresolved`: decides whether a claim is dead.
  - `deadInFile`: walks one file line by line.

## Relationships
- Imports `allowed`, `claimsAPath`, `NOT_A_PATH`, `resolves` and `throughAliases` from `repo-references.ts`. That file supplies the shared path-matching rules.
- Is the audit half of `check-references.ts`, per its module doc. The `AuditContext` (aliases, roots, tails of tracked paths, peer frontend) is the input that sweep supplies, and the sweep presumably applies the floors.
- Tests live in `tests/unit/scripts/docs/audit-citations.test.ts`. `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor, but this file shows no direct interaction with it.

## Notes
- **Markdown handling:** fenced blocks (```` ``` ```` or `~~~`) are skipped.
- **YAML `frontend:` blocks:** a bare `frontend:` key starts a block, tracked by indent. Every deeper-indented line is resolved against the paired frontend. A path that starts with `<peerDirectory>/` is also resolved there.
- **No frontend present:** frontend-targeted claims are skipped. They are still counted as citations.
- **Missing modules:** a `src/modules/<m>/…` path is excused only when this tier lacks `<m>` and the line says "on a tier that has the `<m>` module". Both conditions are required. The backticks are optional and the match is case-insensitive.
- **Out of scope:** `docs/…#anchor` citations are left to `code-citations.ts`. Bare file names and globs are not checked.
- **Citation counts:** `citations` counts every claim found, resolved or not, so the floor reflects how much was read.
