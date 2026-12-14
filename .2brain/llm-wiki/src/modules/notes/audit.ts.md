---
source: src/modules/notes/audit.ts
generated_at: 2026-12-14T08:11:55.261114+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/audit.ts

## Purpose
Declares the audit actions emitted by the notes module (create, update, status change, delete and cover change of a note, as listed in `rules.yaml`). It registers them into the app-wide audit action union by TypeScript module augmentation, so the union grows only with the modules that are enabled.

## Key elements
- `notesAuditActions`: re-exported from `./rules.generated`. This is the audit action vocabulary the module owns, generated from `rules.yaml`.
- `AuditActionMap` augmentation: declared inside `@infrastructure/observability/audit`. It adds a `notes` key whose type is the union of the values of `notesAuditActions`.

## Relationships
- `./rules.generated` (not a graph neighbor) supplies `notesAuditActions`, both for the re-export and for the augmentation type.
- `@infrastructure/observability/audit` (not a graph neighbor) owns `AuditActionMap`, which this file extends. The module doc points there for the rationale.
- The neighbors `src/modules/notes/services/cover.ts`, `src/modules/notes/services/crud.ts` and `src/modules/notes/services/transition.ts` correspond to the cover, create/update/delete and status-change actions listed above. The file content does not show how they import or use `notesAuditActions`.
- `src/modules/notes/tests/integration/service.test.ts` and `src/modules/notes/tests/integration/capabilities.test.ts` are listed neighbors. The file content does not show how they relate to it.

## Notes
- The file has no runtime logic of its own beyond the re-export. Its main effect is on the types.
- Change the action list in `rules.yaml`, not in this file, because the vocabulary is generated.
- Further documentation is at `docs/operate/winston.md#audit-events`.
