---
source: src/modules/locales/audit.ts
source_sha256: 989a4d56152eae4986edf684c95f70d96884bbb7124c43b46b1e4fc31e8af60d
context_sha256: 3e2241eb0d9f58df18d397e60d999250d61ee56bb94df85875a680104996a601
generated_at: 2026-12-14T11:52:20.380619+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/audit.ts

## Purpose
Declares the audit action strings the locales module emits. Each action is a write that changes what users read. Reads are deliberately not audited, so these rows are the only history. The actions are registered by type augmentation rather than a shared enum (the rationale is in `src/modules/account/audit.ts`).

## Key elements
- **`localeAuditActions`**: a `const` object that maps the constant names call sites use to action strings.
  - Locale lifecycle: `ADMIN_LOCALE_CREATED`, `ADMIN_LOCALE_UPDATED`, `ADMIN_LOCALE_ACTIVATED`, `ADMIN_LOCALE_DEACTIVATED` and `ADMIN_LOCALE_DELETED`. These map to `admin.locale.*`.
  - Entry changes: `ADMIN_LOCALE_ENTRY_CREATED`, `ADMIN_LOCALE_ENTRY_UPDATED` and `ADMIN_LOCALE_ENTRY_DELETED`. These map to `admin.locale_entry.*`.
  - `ADMIN_LOCALE_ENTRY_IMPORTED` (`admin.locale_entry.imported`): one action for both bulk routes. The mode goes in the metadata. This gives compliance queries a single prefix to filter on.
  - `ADMIN_TRANSLATION_UPDATED` (`admin.translation.updated`): one action per PATCH request. It covers the upserts and deletes in that request together, not one row per locale touched.
- **`AuditActionMap` augmentation**: `declare module '@infrastructure/observability/audit'` adds a `locales` key. Its type is the union of the values of `localeAuditActions`. This merges them into the app-wide audit action union.

## Relationships
- The graph lists `src/modules/locales/services/entries.ts`, `src/modules/locales/services/languages.ts` and `src/modules/locales/services/translations.ts` as neighbors. From the file's own comments, the actions map to entry changes, locale changes and translation updates.
- `src/modules/locales/tests/integration/translations-core.test.ts` and `src/modules/locales/tests/integration/update-audit.test.ts` are listed as neighbors and presumably check the emitted audit rows. The file itself does not show this.
- `@infrastructure/observability/audit` supplies the `AuditActionMap` interface that this file extends.

## Notes
- Action strings must follow `noun.noun.verb` with snake_case segments, for example `locale_entry`. A cross-cutting test (`tests/cross-cutting/audit-actions.test.ts`, per the file's header comment) enforces this.
- Bulk import and translation PATCH deliberately use a single action each. Don't split them per mode or per locale.
- The file has no runtime logic beyond the constants. The module augmentation exists only for typing.
