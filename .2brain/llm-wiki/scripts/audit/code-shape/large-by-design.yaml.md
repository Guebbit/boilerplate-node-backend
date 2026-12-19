---
source: scripts/audit/code-shape/large-by-design.yaml
source_sha256: 9d1a37c6bf7776c5f070fccfbcc136f1b237a394320a3d7bb5c8edab0cf098c9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T06:01:15.505391+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/code-shape/large-by-design.yaml

## Purpose
An allowlist of files that are intentionally large. The code-shape audit's Large Class step skips every file listed here. The header comment sets the rule for adding entries: add one only after the audit has named the file's jobs and found a single one.

## Key elements
- `files`: a list of entries, currently empty (`files: []`). Per the header comment, each entry is a repo-relative path plus the reason one job needs that many lines.

## Relationships
None. The graph shows no neighbors. The comment says the Large Class step of the code-shape audit reads this file, but the audit's code isn't visible here.

## Notes
- No files are exempt yet.
- Entries need a written justification, not just a path. They should come from an audit finding, not be added up front to silence the audit.
