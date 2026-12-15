---
source: src/modules/notes/frontend-links.yaml
source_sha256: 1536cb2f75a4bbf508be7f9c7ff66cc436265b4ca5fd94bfd0fa550ec40cd6fb
context_sha256: bde8995ce7560ee5e8ac1358960b4b35c7e65287dd6d734646bb983d50dba316
generated_at: 2026-12-14T11:59:43.023858+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/frontend-links.yaml

## Purpose
Declares named frontend route links for the notes module. It maps a symbolic link name to a URL path template, so other code can refer to a page by name instead of hard-coding the path.

## Key elements
- `links` — top-level map of link names to path templates.
- `links.notePublished` — `notes/published/{id}`. This is a published note's public page. The comment in the file says anyone can open it, whether signed in or not. `{id}` is a placeholder for the note's identifier.

## Relationships
- Sits next to `src/modules/notes/openapi.yaml` in the same module. The content here doesn't show a direct reference between the two files, so any link to the API spec is by module association only.

## Notes
- The path has no leading slash and the file doesn't say what base URL it resolves against.
- The file doesn't say how `{id}` is substituted.
