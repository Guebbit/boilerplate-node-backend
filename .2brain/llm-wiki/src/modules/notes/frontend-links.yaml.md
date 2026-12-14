---
source: src/modules/notes/frontend-links.yaml
source_sha256: 1536cb2f75a4bbf508be7f9c7ff66cc436265b4ca5fd94bfd0fa550ec40cd6fb
context_sha256: 41c70801c7dba335ee7d310d270b05087b8a5dbc6e74b42e5928961067e8e853
generated_at: 2026-12-14T08:13:53.168000+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/frontend-links.yaml

## Purpose
Declares frontend link (route) templates for the notes module. It currently defines a single link, for the public page of a published note.

## Key elements
- `links` — top-level map of link names to path templates.
- `links.notePublished` — `notes/published/{id}`; the page for a published note. A comment in the file states that anyone may open it, signed in or not. `{id}` is a placeholder for the note's identifier.

## Relationships
- `shared/rules/frontend-links.generated.yaml` is the neighboring generated file in the shared rules area. Its name suggests it is built from module-level link files like this one. The content shown here does not confirm how that happens.

## Notes
- The path has no leading slash.
- The only information about access is the comment. The file defines no access rules itself.
