---
source: src/modules/notes/rules.yaml
source_sha256: 3f640349b89840a7cd81ae013c36a370eb6962404902fd2e2a90c0a4be43cc1b
context_sha256: bde8995ce7560ee5e8ac1358960b4b35c7e65287dd6d734646bb983d50dba316
generated_at: 2026-12-14T12:02:32.501300+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.yaml

## Purpose
Declares the notes module's audit action names and analytics event names, each with a description. The file is a source of truth for code generation and is not read at runtime. `npm run regenerate` generates a TypeScript file from it. The strings type the app-wide `AuditActionMap` and `AnalyticsEventMap` unions, and a list loaded at runtime would widen them to `string`.

## Key elements
- `audit` is a list of `value` and `description` entries:
  - `note.created`: a note was created.
  - `note.updated`: a note's fields were edited.
  - `note.status_changed`: a note moved between statuses.
  - `note.deleted`: a note was deleted.
  - `note.cover_changed`: a note's cover image was set or removed.
- `analytics` is a list in the same shape:
  - `note_published`: a note was published.

## Relationships
- The file header says `npm run regenerate` generates a file from this one. That output feeds the app-wide `AuditActionMap` and `AnalyticsEventMap` unions.
- `src/modules/notes/openapi.yaml` is a graph neighbor. This file's content shows no direct reference to it, so any link between the two is not visible here.

## Notes
- Edit this YAML, then rerun `npm run regenerate`. Don't edit the generated file by hand, and don't expect a change here to take effect without regenerating.
- Each generated constant's key comes from `value`: uppercase it and turn `.` into `_`. For example, `note.status_changed` becomes `NOTE_STATUS_CHANGED`, and `note_published` becomes `NOTE_PUBLISHED`.
- Audit values use dotted names (`note.created`). Analytics values use snake_case (`note_published`).
