---
source: scripts/audit/code-shape/large-by-design.yaml
source_sha256: 9d1a37c6bf7776c5f070fccfbcc136f1b237a394320a3d7bb5c8edab0cf098c9
context_sha256: a0cf745376b3f855a25c9664860311050c69fbad7f4e5201c604f948943b26a7
generated_at: 2026-12-14T07:06:52.851927+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/code-shape/large-by-design.yaml

## Purpose
An allowlist of files that the code-shape audit's Large Class step skips because they are large on purpose. Each entry is a repo-relative path plus the reason one job needs that many lines. It currently has no entries.

## Key elements
- `files`: a list of entries, each a repo-relative path with a reason. It is currently empty (`files: []`).

## Relationships
- `scripts/audit/code-shape/SKILL.md`: the code-shape audit skill. The file's header says its Large Class step skips the files listed here.

## Notes
- Add an entry only after the audit has named the file's jobs and found that there is just one. Size alone is not a reason to add a file.
- Every entry needs a reason, not just a path.
