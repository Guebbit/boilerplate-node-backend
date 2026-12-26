---
source: scripts/docs/audit-citations.ts
source_sha256: 82dfbb87e8cb4d90d73e029ba63bc733e762cc90cbf0a7f88a484c614c94de8f
context_sha256: 70e6cab17d12a790075d80239fe47db9873ccc37c601259eefbc607de0972a67
generated_at: 2026-12-24T23:32:03.367454+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/audit-citations.ts

## Purpose
Checks that repo paths cited by the audit skills (markdown) and registries (YAML) under `scripts/audit/**` actually exist on the current tier. It is the audit half of `check-references.ts`. It counts every path claim it finds and returns the ones that point at nothing, so a sweep can fail on dead citations.

## Key elements
- `AuditFile`: input file with `path` (`.md` or `.yaml`) and `text`.
- `AuditCitations`: result with `citations` (the count of all claims, resolved or not) and `dead` (a list of `file: path` strings).
- `AuditContext`: the trees a claim resolves against:
  - `aliases`: tsconfig path aliases.
  - `roots`: top-level directories of this repo.
  - `own`: every tail of every tracked path in this repo.
  - `peer`: the same for the paired frontend, or `undefined` if it isn't checked out.
  - `peerDirectory`: the directory name that a path may start with to name the frontend.
- `deadAuditCitations(files, context)`: the main export. It runs every file and returns the summed citation count and the concatenated dead list, in file order.
- `belowAuditFloor(files, citations)`: true if fewer than 18 audit files or fewer than 500 citations were read. This stops a sweep that reads nothing from passing as clean.
- `AUDIT_FLOORS`: the string `"18/500"`, for the refusal message.
- Internal helpers:
  - `spansOf`: pulls backtick spans from markdown, or splits YAML lines on whitespace and punctuation.
  - `expandBraces`: recursively expands `{a,b}` sets.
  - `claimedPath`: decides whether a span is a path claim. It strips `:line` and `#anchor` locators and trailing punctuation, and it rejects URLs, routes, flags, globs and bare names with no `/`.
  - `saysTierHas`: matches the phrase "on a tier that has the `<m>` module".
  - `unresolved`: decides which tree to resolve in and returns the dead path, if any.
  - `deadInFile`: scans one file line by line.

## Relationships
- Imports `allowed`, `claimsAPath`, `NOT_A_PATH`, `resolves` and `throughAliases` from `repo-references.ts`. These supply the shared path-claim and resolution rules.
- `check-references.ts` is the sweep this module is the audit half of. It presumably supplies the files and context and applies the floor. This page does not show that code.
- `tests/unit/scripts/docs/audit-citations.test.ts` is the unit test for this module.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is linked in the dependency graph. The file shows no direct interaction with it.

## Notes
- **Markdown:** only inline-code spans count, and fenced blocks (``` or ~~~) are skipped.
- **YAML:** every token counts. Lines indented under a `frontend:` key are resolved against the paired frontend. A path starting with `<peerDirectory>/` is resolved there too, with the prefix stripped.
- **No frontend:** a frontend-bound claim is skipped (not counted as dead) when `peer` is `undefined`. It is still counted as a citation.
- **Module exemption:** a `src/modules/<m>/…` path is not reported dead if the tree lacks that module and the line says "on a tier that has the `<m>` module". Both conditions are required.
- **Deliberately not checked:**
  - `docs/…#anchor` targets (covered by `code-citations.ts`).
  - Bare file names.
  - Globs.
  - Paths starting with `/` or `.`.
- **Locators:** only the part before the first `#` or `:` is checked.
