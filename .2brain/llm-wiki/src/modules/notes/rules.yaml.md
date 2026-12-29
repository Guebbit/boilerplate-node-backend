---
source: src/modules/notes/rules.yaml
source_sha256: 3f640349b89840a7cd81ae013c36a370eb6962404902fd2e2a90c0a4be43cc1b
context_sha256: bde8995ce7560ee5e8ac1358960b4b35c7e65287dd6d734646bb983d50dba316
generated_at: 2026-12-29T06:31:20.376716+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/rules.yaml

## Purpose
Declares the note module's audit action names and analytics event names, each with a description. It isn't read at runtime. `npm run regenerate` turns it into `rules.generated.ts`. The strings type the app-wide `AuditActionMap` and `AnalyticsEventMap` unions, and a list loaded at runtime would widen them to `string`.

## Key elements
- `audit` list: each entry has a `value` and a `description`.
  - `note.created`: a note was created.
  - `note.updated`: a note's fields were edited.
  - `note.status_changed`: a note moved between statuses.
  - `note.deleted`: a note was deleted.
  - `note.cover_changed`: a note's cover image was set or removed.
- `analytics` list: has one entry, `note_published` (a note was published).

## Relationships
- The only graph neighbor is `src/modules/notes/openapi.yaml`. The content of `rules.yaml` shows no reference to it, and no interaction is visible from this file alone.
- The generated `rules.generated.ts` is the real consumer. It feeds the app-wide `AuditActionMap` and `AnalyticsEventMap` types.

## Notes
- Don't edit `rules.generated.ts` by hand. Edit this file and rerun `npm run regenerate`.
- Each generated constant's key is derived from `value`: uppercase, with `.` replaced by `_`. For example, `note.status_changed` gives `NOTE_STATUS_CHANGED`.
- Audit values use dotted names (`note.created`). The analytics value uses snake_case (`note_published`).
- Changes here take effect only after regeneration, because nothing reads this file at boot.
