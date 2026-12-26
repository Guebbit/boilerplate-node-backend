---
source: src/modules/notes/rules.yaml
source_sha256: 3f640349b89840a7cd81ae013c36a370eb6962404902fd2e2a90c0a4be43cc1b
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:34:52.114251+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.yaml

## Purpose
Declares the note module's audit action names and analytics event names, each with a description. It is a source list for code generation, not a runtime config. Per the header comment, `npm run regenerate` turns it into a generated TypeScript file (`rules.generated.ts`, named in the comment). The generated strings type the app-wide `AuditActionMap` / `AnalyticsEventMap` unions. Loading the list at runtime would widen those types to `string`.

## Key elements
- `audit` — list of `value` / `description` entries:
  - `note.created`: a note was created.
  - `note.updated`: a note's fields were edited.
  - `note.status_changed`: a note moved between statuses.
  - `note.deleted`: a note was deleted.
  - `note.cover_changed`: a note's cover image was set or removed.
- `analytics` — list of `value` / `description` entries:
  - `note_published`: a note was published.

## Relationships
No graph neighbors. The only links are those named in the header comment: `npm run regenerate` consumes this file, and its output feeds `AuditActionMap` and `AnalyticsEventMap`. None of these appear in the dependency graph shown here.

## Notes
- The file is not read at boot. Edit it, then run `npm run regenerate`. Otherwise the generated TypeScript will not include the change.
- The constant's key is derived from `value`: uppercase, with `.` changed to `_`. For example, `note.status_changed` gives `NOTE_STATUS_CHANGED`.
- Audit values use dotted names (`note.created`). The analytics value uses snake_case (`note_published`).
