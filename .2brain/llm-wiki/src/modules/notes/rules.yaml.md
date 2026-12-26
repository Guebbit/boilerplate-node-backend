---
source: src/modules/notes/rules.yaml
source_sha256: 3f640349b89840a7cd81ae013c36a370eb6962404902fd2e2a90c0a4be43cc1b
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-25T00:24:20.232830+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.yaml

## Purpose
Declares the note module's audit action names and analytics event names as YAML data. It is not read at boot. `npm run regenerate` generates a TypeScript file from it, so the strings can type the app-wide `AuditActionMap` / `AnalyticsEventMap` unions. Loading the list at runtime would widen the types to `string`.

## Key elements
- `audit` list: each entry has a `value` and a `description`.
  - `note.created`: a note was created.
  - `note.updated`: a note's fields were edited.
  - `note.status_changed`: a note moved between statuses.
  - `note.deleted`: a note was deleted.
  - `note.cover_changed`: a note's cover image was set or removed.
- `analytics` list: same entry shape.
  - `note_published`: a note was published.

## Relationships
No graph neighbors. The file's own comments say only that `npm run regenerate` reads it, and that the generated output types the `AuditActionMap` / `AnalyticsEventMap` unions.

## Notes
- Edit this YAML, then run `npm run regenerate`. Don't hand-edit the generated output.
- Each constant's key is derived from its `value`: uppercase, with `.` replaced by `_`. For example, `note.status_changed` gives `NOTE_STATUS_CHANGED`.
- Audit values use dotted names (`note.created`). Analytics values use snake_case (`note_published`).
