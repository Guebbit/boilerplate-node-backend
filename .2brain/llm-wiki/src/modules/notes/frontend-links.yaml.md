---
source: src/modules/notes/frontend-links.yaml
source_sha256: 1536cb2f75a4bbf508be7f9c7ff66cc436265b4ca5fd94bfd0fa550ec40cd6fb
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-25T00:23:33.202161+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/frontend-links.yaml

## Purpose
A YAML map of named frontend routes for the notes module. It gives each page a stable key and a URL path template, so other code can refer to a page by name and not hard-code the path.

## Key elements
- `links` — the top-level mapping of link names to path templates.
- `links.notePublished` — `notes/published/{id}`. This is the public page for a published note. `{id}` is a placeholder for the note's identifier. The comment says anyone can open it, signed in or not.

## Relationships
The dependency graph shows no neighbors. Nothing visible in the file imports it or is imported by it.

## Notes
- The path has no leading slash, so it is relative.
- `{id}` is only a template placeholder. The file doesn't show how it gets substituted.
