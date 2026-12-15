---
source: src/modules/notes/audit.ts
source_sha256: f33b83f4f6569f0e3f4c0943525840f081cf3f35098270c2f8818d20fb9ee06f
context_sha256: 7ba2b99c139553290754adc6b648f9d36e0428757b9c2a250fa02e792def5acb
generated_at: 2026-12-14T11:57:41.070019+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/audit.ts

## Purpose
Declares the audit actions the `notes` module emits. It re-exports the generated action vocabulary and uses TypeScript module augmentation to add the module's action type to the app-wide `AuditActionMap`. The union of audit actions therefore grows only with the modules that are enabled. The covered events are create, update, status change, delete and cover change of a note, and they are listed in `rules.yaml`.

## Key elements
- `notesAuditActions` (re-exported from `./rules.generated`): the audit action vocabulary for notes, generated from `rules.yaml`.
- `declare module '@infrastructure/observability/audit'`: augments `AuditActionMap` with a `notes` key. Its type is the union of the values of `notesAuditActions`.

## Relationships
- The graph neighbors `src/modules/notes/services/cover.ts`, `src/modules/notes/services/crud.ts` and `src/modules/notes/services/transition.ts` match the actions described here (cover change, create/update/delete, status change). The file content shows no direct import or call between them and this file.
- The integration tests `src/modules/notes/tests/integration/capabilities.test.ts` and `src/modules/notes/tests/integration/service.test.ts` are also graph neighbors. The file content doesn't show how they use this file.

## Notes
- The file has no runtime logic of its own. The action list is generated from `rules.yaml`, so edit that and regenerate rather than hand-editing the list.
- The file header points to `AuditActionMap` in the observability audit module for why this augmentation approach is used, and to `docs/operate/winston.md#audit-events` for further documentation.
- The `notes` key in `AuditActionMap` only exists when this module is included in the build, which is the point of the augmentation.
