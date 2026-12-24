---
source: src/modules/notes/frontend-links.yaml
source_sha256: 1536cb2f75a4bbf508be7f9c7ff66cc436265b4ca5fd94bfd0fa550ec40cd6fb
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:34:04.374184+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/frontend-links.yaml

## Purpose
A YAML file that declares named frontend routes for the notes module. It gives other code a single place to look up URL patterns by key instead of hardcoding paths.

## Key elements
- `links` — top-level map of link names to route templates.
- `links.notePublished` — `notes/published/{id}`. The public page of a published note. A comment in the file says anyone may open it, signed in or not. `{id}` is a placeholder for the note's identifier.

## Relationships
The dependency graph shows no neighbors. Nothing in the file's content references other files, and no consumers are visible from here.

## Notes
- Paths are relative (no leading slash) and use `{id}` as the parameter placeholder.
- The comment on `notePublished` marks the route as publicly accessible, with no authentication required.
