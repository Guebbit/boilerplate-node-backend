---
source: src/modules/locales/tests/integration/translations-core.test.ts
source_sha256: e7e2e7c2068395865de0b32895824a1b77a5aad962a367f9a3ea48ae6cff2d97
context_sha256: df0dd60707985a35b381cb8c2be0634b0e0d9edb90855dfe8c2e7c2bdcf3cf6e
generated_at: 2026-12-14T11:56:47.413330+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/integration/translations-core.test.ts

## Purpose
Integration test suite for the locales service's translator-facing API, `getEntityTranslations` and `updateEntityTranslations`. It runs against a real database using the `note` entity as the registered translatable target. Mongo is needed for the registry lookup, the `locales` collection check, the entity's own text read (for the source digest a row is stamped with) and the default-language handling.

## Key elements
- **Setup**: `setupTestDb()` provides the database. `beforeAll` calls `localeService.setTranslatables(resolveTranslatables(enabledModules))` to register the real targets. `afterAll` resets them to `{}`. `beforeEach` creates the default locale with `givenLocale('en')`.
- **Audit port mock**: `jest.mock` replaces `@infrastructure/observability/audit` with `auditPortMock()` from `@tests/ports`.
- **`FALLBACK`**: the default language, `'en'`.
- **`leftoverDefaultRow(id, fields)`**: writes a default-language translation row directly through `translationRepository.upsertEntityLocale`. This simulates data from an old write or a changed fallback locale, since the service refuses to write such a row.
- **`createEntity`**: creates a note with a random owner id through `createNote`.
- **`getEntityTranslations` tests**:
  - An unregistered entity type returns 404.
  - A missing entity returns 404.
  - An entity with no rows returns the entity's own text as `source` (with its `deriveSourceDigest`) and an empty `translations` list.
  - Rows are sorted by locale, and a leftover default-language row is excluded.
  - A row's `outdated` flag turns true after the note's text changes (edited via `readNote` and `saveNote`), and the source digest updates.
- **`updateEntityTranslations` tests**:
  - An unregistered entity type returns 404.
  - An unknown locale returns 422.
  - A missing entity returns 404 and writes no rows.
  - A malformed entity id rejects before any row is written.
  - When `markEdited` fails, no row is written, because the write and the tag bump share one transaction.
  - A race test, `it.each` over PATCH (`updateEntityTranslations`) and PUT (`replaceEntityTranslations`), deletes the owner mid-save. It expects 404, zero documents in the `translations` collection, and no `ADMIN_TRANSLATION_UPDATED` audit event.
  - An inactive (draft) locale accepts content and the editor lists it.
  - A draft locale's text is not resolved or searchable. This uses `resolveEntityFields` and `findEntityIdsByFieldMatch`.

## Relationships
- `@modules/locales/services` (`localeService`) is the system under test.
- `@modules/locales/repository` supplies `translationRepository`, `localeRepository` and `deriveSourceDigest`. It is used to seed rows and to assert on stored state.
- `@modules/locales/model` supplies `localeModel`.
- `@modules/locales/audit` supplies `localeAuditActions`, used to check that no audit event is emitted on a failed save.
- `@kernel/registry` supplies `resolveTranslatables`. `src/modules.ts` supplies `enabledModules`. Together they register the real translatable targets.
- `@modules/locales/tests/factories` supplies `givenLocale`. `@modules/notes/tests/factories` supplies `createNote`, `readNote` and `saveNote`.
- `tests/support/setup-test-db.ts`, `tests/support/ports.ts` (`observePort`, `auditPortMock`) and `tests/support/callers.ts` (`testCallerContext`) supply the database, port-mocking and caller-context helpers.
- `@infrastructure/observability/audit` is mocked, and `emitAuditEvent` is observed.

## Notes
- The real note translatable target is used on purpose. Importing the notes repository directly from a locales test would be the hidden cross-module coupling that `tests/cross-cutting/translatable-targets.test.ts` guards against.
- Failure tests swap in a wrapped `note` target with a custom `markEdited`, then restore the real targets (in `finally` for the race test).
- In the race test the owner is deleted without the save's session, so the delete commits first. Asserting zero rows matters because the 404 alone would also be returned for a gone owner.
- The suite assumes `en` is the default language in every environment (the comment points to `.env-note`).
