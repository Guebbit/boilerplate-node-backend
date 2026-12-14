---
source: src/modules/notes/rules.yaml
source_sha256: 3f640349b89840a7cd81ae013c36a370eb6962404902fd2e2a90c0a4be43cc1b
context_sha256: f6068d81f33ce7b93e96d7f423335681bd9ac8809b1c39e35b5c673d301d334b
generated_at: 2026-12-14T08:16:07.386620+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.yaml

## Purpose
Declares the note module's audit-action and analytics-event names as a YAML list. It is not read at runtime. According to its header comment, `npm run regenerate` generates a TypeScript module from it, so the strings can type the app-wide `AuditActionMap` / `AnalyticsEventMap` unions (a runtime-loaded list would widen to `string`).

## Key elements
- `audit` list, each entry with a `value` and `description`:
  - `note.created`: a note was created.
  - `note.updated`: a note's fields were edited.
  - `note.status_changed`: a note moved between statuses.
  - `note.deleted`: a note was deleted.
  - `note.cover_changed`: a note's cover image was set or removed.
- `analytics` list:
  - `note_published`: a note was published.

## Relationships
- `shared/rules/audit-actions.yaml` is a sibling rules file. The two are linked in the dependency graph, but this file's content shows no direct reference to it. The header comment says only that the generated output types the app-wide `AuditActionMap` / `AnalyticsEventMap` unions.

## Notes
- Editing this file has no effect until `npm run regenerate` is run, since nothing reads the YAML at boot.
- Each generated constant's key is derived from `value`: uppercase, with `.` replaced by `_` (for example, `note.created` becomes `NOTE_CREATED`).
- Audit values use dotted names (`note.created`). The analytics value uses an underscore name (`note_published`).
