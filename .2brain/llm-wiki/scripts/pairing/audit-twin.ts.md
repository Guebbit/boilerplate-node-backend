---
source: scripts/pairing/audit-twin.ts
source_sha256: ff0c7f1025c77e0cc0d54fcf0bac588e3e9a53ef89f67ddb143978c551a06456
context_sha256: f1b52c9fc462b01f42c64399696a9857aebd02860fe90efab1948bd5cc8f770f
generated_at: 2026-12-14T10:11:54.143045+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/pairing/audit-twin.ts

## Purpose
Checks that `scripts/audit/RULES.md` and `scripts/audit/check-clean.ts` are identical in this repo and its sibling checkout (the frontend or backend counterpart), so an audit rule changed on one side cannot silently diverge. The file itself is byte-identical in both repos.

## Key elements
- `AUDIT_TWIN_FILES`: the two paths that must match across repos (`scripts/audit/RULES.md`, `scripts/audit/check-clean.ts`).
- `PER_REPO_MARKER`: the string `<!-- per-repo -->`. Any line containing it is excluded from comparison.
- `AuditTwinProblem`: `{ file, status }`, where `status` is `'drift' | 'missing-here' | 'missing-there'`.
- `comparableText(text)`: splits on newlines, drops lines containing the marker, and rejoins. It is applied to both files, not just Markdown.
- `compareAuditTwin(siblingRoot, here = process.cwd())`: for each twin file, reports `missing-here` or `missing-there` if a copy is absent. Otherwise it compares the `comparableText` of both and reports `drift` if they differ. It returns an empty array when the pair agrees.
- `formatAuditTwinProblems(problems, siblingRoot)`: builds the human-readable failure message, or an empty string when there are no problems. The message tells the reader to make the change in both repos.

## Relationships
- `tests/unit/scripts/pairing/audit-twin.test.ts` is the unit test for this module.
- `scripts/pairing/check-spec-identity.ts` is a sibling in the pairing scripts. It is not imported here.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor, but nothing in this file shows a direct interaction with it.

## Notes
- This is deliberately not a `SHARED_FILES` entry. That list holds files this repo produces and copies across, whereas these two files are authored on either side.
- The marker is meant for the only lines allowed to differ per repo, such as the report root and the mutation commands. The filter runs on `check-clean.ts` too, so a marked line there is also ignored.
- The module only exports pure check and format functions. It does not run itself or set an exit code, so a caller has to supply the sibling path and act on the result.
- Edits must be mirrored into the other repo's copy of this file.
