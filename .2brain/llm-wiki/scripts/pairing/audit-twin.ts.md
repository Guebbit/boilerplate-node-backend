---
source: scripts/pairing/audit-twin.ts
source_sha256: c33c63b517933dfbeb0ee6409b6952ab9b9fef4a241e99af0c709cdf562d693d
context_sha256: f1b52c9fc462b01f42c64399696a9857aebd02860fe90efab1948bd5cc8f770f
generated_at: 2026-12-19T04:32:08.262740+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/audit-twin.ts

## Purpose
Checks that the audit files shared by this repo and its sibling repo (the frontend) stay identical, so a change made on one side can't silently fork. It is kept apart from `SHARED_FILES` because that list covers files this repo produces and copies across, while these files are authored on either side. The frontend carries a byte-identical copy of this script.

## Key elements
- `AUDIT_TWIN_FILES`: the compared paths: `scripts/audit/RULES.md`, `scripts/audit/check-clean.ts` and `scripts/ci/check-workflows.mts`.
- `PER_REPO_MARKER`: the string `<!-- per-repo -->`. A line containing it is dropped before comparison.
- `AuditTwinProblem`: `{ file, status }`, where status is `'drift'`, `'missing-here'` or `'missing-there'`.
- `comparableText(text)`: splits on newlines, removes lines containing the marker, and rejoins.
- `compareAuditTwin(siblingRoot, here = process.cwd())`: checks each twin file in both roots. It returns `missing-here` or `missing-there` if a copy is absent, and `drift` if the comparable text differs. It returns an empty array when the pair agrees.
- `formatAuditTwinProblems(problems, siblingRoot)`: builds the failure message, which lists each file with its status and tells the reader to make the change in both repos. It returns `''` when there are no problems.

## Relationships
- `tests/unit/scripts/pairing/audit-twin.test.ts` is the unit test for this module.
- `scripts/pairing/check-spec-identity.ts` sits in the same `pairing` directory. This file's content shows no direct import or call between the two.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. This file's content shows no direct interaction with it.

## Notes
- The marker filter is applied to every file, but the header says only RULES.md is compared without per-repo lines. The marker only matters where a file contains it, such as the report root and mutation commands in RULES.md.
- The comparison is exact string equality after the filter, so whitespace and line-ending differences count as drift.
- `missing-here` is checked before `missing-there`. If both copies are missing, only `missing-here` is reported.
- The module performs no I/O beyond reading files. The caller decides what to do with the problems or the message.
