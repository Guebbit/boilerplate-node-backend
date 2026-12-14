---
source: scripts/pairing/audit-twin.ts
source_sha256: ff0c7f1025c77e0cc0d54fcf0bac588e3e9a53ef89f67ddb143978c551a06456
context_sha256: f1b52c9fc462b01f42c64399696a9857aebd02860fe90efab1948bd5cc8f770f
generated_at: 2026-12-14T07:22:27.218393+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/audit-twin.ts

## Purpose
Checks that `scripts/audit/RULES.md` and `scripts/audit/check-clean.ts` are identical in this repo and its sibling checkout, so an audit rule changed on one side cannot silently fork. It is deliberately a separate file rather than a `SHARED_FILES` entry, because that list covers files this repo produces and copies across, whereas these two are authored on either side. The frontend carries a byte-identical copy of this file.

## Key elements
- `AUDIT_TWIN_FILES`: the two paths compared (`scripts/audit/RULES.md`, `scripts/audit/check-clean.ts`).
- `PER_REPO_MARKER`: the string `<!-- per-repo -->`. Any line containing it is excluded from comparison (report root, mutation commands).
- `AuditTwinProblem`: `{ file, status }`, where status is `'drift' | 'missing-here' | 'missing-there'`.
- `comparableText(text)`: splits on newlines, drops lines containing the marker, and rejoins.
- `compareAuditTwin(siblingRoot, here = process.cwd())`: for each twin file, returns `missing-here` or `missing-there` if a copy is absent. Otherwise it compares the `comparableText` of both copies and returns `drift` if they differ. Returns an empty array when the pair agrees.
- `formatAuditTwinProblems(problems, siblingRoot)`: builds the human-readable failure message, or `''` when there are no problems. The message tells the reader to make the change in both repos and mentions the per-repo marker.

## Relationships
- `tests/unit/scripts/pairing/audit-twin.test.ts` is the unit test for this module.
- `scripts/pairing/check-spec-identity.ts` is a sibling in the pairing scripts. No direct interaction is visible in this file.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. No direct interaction is visible in this file.

## Notes
- `comparableText` is applied to both files, including `check-clean.ts`, so per-repo marker lines are dropped from the TypeScript file as well as from RULES.md. The doc comment describes the marker only in the Markdown context.
- Comparison is exact text equality after marker filtering. No whitespace normalization is done.
- The check for a missing local file runs before the check for a missing sibling file, so if both are absent the result is `missing-here`.
- Because this file is mirrored byte-for-byte in the frontend, edits must be made in both repos.
