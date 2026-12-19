---
source: scripts/audit/code-shape/large-by-design.yaml
source_sha256: 9d1a37c6bf7776c5f070fccfbcc136f1b237a394320a3d7bb5c8edab0cf098c9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:24:44.399103+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/audit/code-shape/large-by-design.yaml

## Purpose
A YAML allowlist of files that are intentionally large. The code-shape audit's Large Class step skips every file listed here. It currently has no entries.

## Key elements
- `files`: a list of entries. Each entry is a repo-relative path plus the reason one job needs that many lines. It is currently `[]`.

## Relationships
No graph neighbors are recorded. The header comment says the code-shape audit's Large Class step uses this file. The audit code that reads it isn't shown here.

## Notes
- Add an entry only after the audit has named the file's jobs and found that the file has just one.
- Each entry should state its reason. The header comment says to give one, but this file doesn't show the entry's exact schema.
