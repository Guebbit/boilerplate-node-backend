---
source: scripts/pairing/audit-twin.ts
source_sha256: c33c63b517933dfbeb0ee6409b6952ab9b9fef4a241e99af0c709cdf562d693d
context_sha256: f1b52c9fc462b01f42c64399696a9857aebd02860fe90efab1948bd5cc8f770f
generated_at: 2026-12-19T06:06:14.175923+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/audit-twin.ts

## Purpose
Checks that the audit files shared by this repo and its sibling repo (the frontend) stay identical, so a change made on one side can't silently fork. It's a separate file rather than a `SHARED_FILES` entry because that list covers files this repo produces and copies across, while these files are authored on either side. The frontend carries a byte-identical copy of this module.

## Key elements
- `AUDIT_TWIN_FILES`: the three compared paths: `scripts/audit/RULES.md`, `scripts/audit/check-clean.ts` and `scripts/ci/check-workflows.mts`.
- `PER_REPO_MARKER`: the string `<!-- per-repo -->`. A line containing it is dropped from the comparison.
- `AuditTwinProblem`: `{ file, status }`, where `status` is `'drift'`, `'missing-here'` or `'missing-there'`.
- `comparableText(text)`: splits on newlines, removes lines containing the marker, and rejoins them.
- `compareAuditTwin(siblingRoot, here = process.cwd())`: reads each twin file from both roots. It reports `missing-here` or `missing-there` if a copy is absent, and `drift` if the `comparableText` values differ. It returns one entry per mismatched file, or an empty array if the pair agrees.
- `formatAuditTwinProblems(problems, siblingRoot)`: returns an empty string when there are no problems. Otherwise it returns a message that lists each `file: status` and tells the reader to make the change in both repos.

## Relationships
- `tests/unit/scripts/pairing/audit-twin.test.ts` is the unit test for this module.
- `scripts/pairing/check-spec-identity.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbors. Nothing in this file imports or references them, so any link between them isn't visible here.

## Notes
- The marker filter is applied to every file, not just `RULES.md`. The doc comment says it is meant for the Markdown file, where the report root and mutation commands are the intended differences.
- Missing-file checks run in order: this repo's copy first, then the sibling's. If both are absent, only `missing-here` is reported.
- The module only compares and formats. It doesn't print or exit, so the caller decides how to surface the message.
