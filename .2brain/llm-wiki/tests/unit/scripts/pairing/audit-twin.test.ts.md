---
source: tests/unit/scripts/pairing/audit-twin.test.ts
source_sha256: e44530730b872643916f394d3987786d55baf6fe68fb8b2d334aa2f3125b0262
context_sha256: 3145b95c255651b1ac36c39dad49c20340f9ad6c64d9a73e7acc81115a96adee
generated_at: 2026-12-14T09:30:07.593413+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/pairing/audit-twin.test.ts

## Purpose
Unit tests for `scripts/pairing/audit-twin.ts`, which checks that the audit rules and the tripwire are identical in two sibling repos. The tests run against two throwaway temp roots, so no real sibling checkout is needed.

## Key elements
- `roots` / `afterEach`: track every temp root created in a case and delete them after each test.
- `makeRoot(overrides)`: creates a temp dir containing every file in `AUDIT_TWIN_FILES`. Each file defaults to `# <file>\n- a rule\n`. An override replaces a file's content, and a `null` override leaves the file out. It returns the root path.
- `describe('compareAuditTwin')` covers:
  - identical roots give `[]`;
  - a differing `scripts/audit/RULES.md` gives `{ file, status: 'drift' }`;
  - a differing `scripts/audit/check-clean.ts` gives `drift`;
  - `RULES.md` lines carrying `PER_REPO_MARKER` are ignored when they differ;
  - a file missing on one side gives `missing-there` or `missing-here`.
- `describe('formatAuditTwinProblems')`: an empty problem list gives `''`. Otherwise the message contains `<file>: <status>` for each problem.

## Relationships
- Imports `AUDIT_TWIN_FILES`, `PER_REPO_MARKER`, `compareAuditTwin` and `formatAuditTwinProblems` from `scripts/pairing/audit-twin.ts`, the only module under test.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a neighbor in the graph. This file does not import it or call into it.

## Notes
- Argument order matters. The first argument to `compareAuditTwin` is the sibling repo and the second is this repo. A file absent from the first gives `missing-there`, and one absent from the second gives `missing-here`.
- The per-repo marker exemption is only tested on `RULES.md` lines. The `check-clean.ts` test only covers plain drift.
- `afterEach`, `describe`, `it` and `expect` are used as globals, with no import from a test framework.
