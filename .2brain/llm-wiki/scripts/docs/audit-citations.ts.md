---
source: scripts/docs/audit-citations.ts
source_sha256: 0da594cc0bc38048e97604e5ed3ad3aa4f7ebbb0b3efd6cc4fcd95445dff8d7c
context_sha256: 70e6cab17d12a790075d80239fe47db9873ccc37c601259eefbc607de0972a67
generated_at: 2026-12-14T10:05:19.450786+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/audit-citations.ts

## Purpose

Audits the repo paths cited by the audit skills (markdown) and registries (YAML) under `scripts/audit/**`, checking that each cited file or directory exists on the current tier. It is the audit half of `check-references.ts`. A path under a YAML `frontend:` key, or written as `<frontend directory>/…`, is resolved in the paired frontend instead, and skipped if none is checked out.

## Key elements

- `AuditFile` — input shape: repo-relative `path` (`.md` or `.yaml`) and `text`.
- `AuditCitations` — result: `citations` (every path claim found, resolved or not) and `dead` (`file: path` strings for claims that resolve to nothing).
- `AuditContext` — what claims resolve against: `aliases`, `roots`, `own` (tails of this repo's tracked paths), `peer` (paired frontend's tails, or `undefined`), and `peerDirectory`.
- `deadAuditCitations(files, context)` — main entry point. Skips the tier-parity registry, scans each file, and returns the total claim count and the dead claims in file order.
- `belowAuditFloor(files, citations)` — true when fewer than 18 audit files or 500 citations were read, so a sweep that stops reading anything cannot pass as clean.
- `AUDIT_FLOORS` — the `"18/500"` string used in the refusal message.
- Internal helpers:
  - `spansOf` extracts candidate spans: backtick code in markdown, whitespace/punctuation-split tokens in YAML.
  - `expandBraces` recursively expands `{a,b}` sets.
  - `claimedPath` turns a span into a repo path claim, or `undefined`.
  - `saysTierHas` matches "on a tier that has the `<m>` module".
  - `unresolved` decides whether a claim is dead.
  - `deadInFile` walks one file's lines.

## Relationships

- Imports `allowed`, `claimsAPath`, `NOT_A_PATH`, `resolves` and `throughAliases` from `repo-references.ts`. They do the alias mapping, the "is this a path claim" test, the allow-list and the tail lookup.
- `check-references.ts` is the parent sweep that this module serves. It supplies the files and context and reads the `citations` count against the floors.
- `tests/unit/scripts/docs/audit-citations.test.ts` is the unit test for this module.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. The file content shows no direct interaction with it.

## Notes

- **Not checked:** `docs/…#anchor` citations (`code-citations.ts` already covers them), bare file names, globs, URLs, and tokens starting with `/` or `.`.
- **Locators:** `#anchor` and `:line` suffixes and trailing `,.;` or `/` are stripped before resolving.
- **Fences:** markdown fenced blocks (``` or ~~~) are skipped. YAML `frontend:` blocks are tracked by indentation.
- **Missing-module exemption:** a `src/modules/<m>/…` path is not reported only when this tier lacks module `<m>` and the line says "on a tier that has the `<m>` module".
- **Excluded file:** the tier-parity registry (the `TIER_PARITY_REGISTRY` constant in this file) is skipped on purpose. It names other tiers' files, and its own tool reports entries that match nothing.
- **Finding format:** findings for frontend paths are prefixed `frontend `, and the tail has the frontend directory prefix removed.
