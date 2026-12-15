---
source: tests/unit/scripts/pairing/audit-twin.test.ts
source_sha256: e44530730b872643916f394d3987786d55baf6fe68fb8b2d334aa2f3125b0262
context_sha256: 3145b95c255651b1ac36c39dad49c20340f9ad6c64d9a73e7acc81115a96adee
generated_at: 2026-12-14T14:15:29.737589+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/audit-twin.test.ts

## Purpose
Unit tests for `scripts/pairing/audit-twin.ts`, which checks that the audit rules and the tripwire files are identical in two sibling repos. The tests build two temporary repo roots, so no real sibling checkout is needed.

## Key elements
- `roots` / `afterEach`: track every temp root created in a case and remove them after each test.
- `makeRoot(overrides)`: creates a temp dir holding every file in `AUDIT_TWIN_FILES`, each with default content `# <file>\n- a rule\n`. An override replaces a file's content, and a `null` override leaves the file out. It returns the root path.
- `describe('compareAuditTwin')` covers these cases:
  - Identical roots give `[]`.
  - A differing `scripts/audit/RULES.md` gives `{ file, status: 'drift' }`.
  - A differing `scripts/audit/check-clean.ts` gives the same `drift` result.
  - Lines carrying `PER_REPO_MARKER` in `RULES.md` are ignored when they differ.
  - A file absent on one side gives `missing-there` (the first argument, the sibling, lacks it) or `missing-here` (the second argument, this repo, lacks it).
- `describe('formatAuditTwinProblems')`: returns `''` for no problems, and otherwise a message containing lines like `scripts/audit/RULES.md: drift`.

## Relationships
- Imports `AUDIT_TWIN_FILES`, `PER_REPO_MARKER`, `compareAuditTwin` and `formatAuditTwinProblems` from `scripts/pairing/audit-twin.ts`, the only module under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- Argument order matters: `compareAuditTwin(sibling, here)`. The `missing-there` and `missing-here` statuses depend on it.
- The per-repo marker exemption is only tested on `RULES.md` lines.
