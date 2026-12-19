---
source: src/modules/notes/audit.ts
source_sha256: f33b83f4f6569f0e3f4c0943525840f081cf3f35098270c2f8818d20fb9ee06f
context_sha256: 7ba2b99c139553290754adc6b648f9d36e0428757b9c2a250fa02e792def5acb
generated_at: 2026-12-19T04:40:40.630734+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/audit.ts

## Purpose
Declares the audit actions the `notes` module emits. It adds them to the app-wide audit action union through TypeScript module augmentation, so the union only includes actions from modules that are enabled. The covered events are note create, update, status change, delete and cover change. They are listed in `rules.yaml`.

## Key elements
- `notesAuditActions`: re-exported from `./rules.generated`. It is the audit action vocabulary for this module, generated from `rules.yaml`.
- `declare module '@infrastructure/observability/audit'`: augments `AuditActionMap` with a `notes` key. Its type is the union of the values of `notesAuditActions`.

## Relationships
- `src/modules/notes/services/cover.ts`, `src/modules/notes/services/crud.ts` and `src/modules/notes/services/transition.ts` are graph neighbors. Their names match the actions described here (cover change, create/update/delete, status change). The file content doesn't show how they use this file.
- `src/modules/notes/tests/integration/capabilities.test.ts` and `src/modules/notes/tests/integration/service.test.ts` are also graph neighbors. How they use this file isn't shown either.

## Notes
- The file has no runtime logic of its own. The only runtime effect is the re-export, and the augmentation exists only at type level.
- To change the action list, edit `rules.yaml` and regenerate. Don't edit this file.
- The module doc points to `docs/operate/winston.md#audit-events` and to the `AuditActionMap` documentation in `src/infrastructure/observability/audit.ts` for the rationale.
