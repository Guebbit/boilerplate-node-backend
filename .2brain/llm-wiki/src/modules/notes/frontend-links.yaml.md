---
source: src/modules/notes/frontend-links.yaml
source_sha256: 1536cb2f75a4bbf508be7f9c7ff66cc436265b4ca5fd94bfd0fa550ec40cd6fb
context_sha256: bde8995ce7560ee5e8ac1358960b4b35c7e65287dd6d734646bb983d50dba316
generated_at: 2026-12-29T06:30:46.570635+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/frontend-links.yaml

## Purpose
Declares the frontend route links for the notes module. It maps a symbolic link name to a URL path template, so other code can refer to a page by name instead of hard-coding the path.

## Key elements
- `links` is the top-level map of link names to path templates.
- `links.notePublished` is `notes/published/{id}`. It is the public page for a published note. A comment in the file says anyone can open it, signed in or not. `{id}` is a path placeholder for the note's identifier.

## Relationships
- `src/modules/notes/openapi.yaml` is a sibling in the same module. This file's content shows no explicit reference to it, and the graph link is only a module-level association.

## Notes
- The path has no leading slash. Whatever resolves these links has to supply the base.
- Only one link is defined.
