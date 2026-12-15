---
source: src/modules/locales/services/languages.ts
source_sha256: 295c41055c2c3da1c8efd466a09a8e6e58939dc8a044646498ddd380525879ff
context_sha256: facba21622125841ad3b6c33c5bf7f993bd2d300e07c29eaada17af05dcc88fd
generated_at: 2026-12-14T11:54:31.742285+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/services/languages.ts

## Purpose
Service functions for the language rows of the locales module: registering a language, editing its display fields, switching it on or off, and deleting it with everything translated into it. It also hosts the shared rules other services reuse: the standard "language not found" rejection and the refusal of unknown apps on writes (which would otherwise store invisible copy).

## Key elements
- `languageNotFound()`: builds the 404 `LOCALE_LANGUAGE_NOT_FOUND` rejection used by every route in the module.
- `rejectUnknownApp(app)`: returns a 422 `LOCALE_APP_UNKNOWN` rejection if `isKnownApp` fails, otherwise `undefined`.
- `createLanguage(payload, context?)`:
  - Normalizes the tag and rejects with 409 if the tag already exists.
  - Creates the row with trimmed names, direction defaulting to `ltr`, and `active` defaulting to `true`.
  - Records an `ADMIN_LOCALE_CREATED` audit entry, refreshes the overlay, and returns 201.
- `updateLanguage(tag, payload, context?)`:
  - Edits `name`, `nativeName` and `direction`, assigning only the fields that are defined.
  - Builds audit metadata with `auditChanges` before the assignments, then saves, audits (`ADMIN_LOCALE_UPDATED`) and refreshes the overlay.
  - Does not change `active`.
- `activateLanguage` / `deactivateLanguage(tag, context?)`: thin wrappers over the private `setActive`.
- `setActive` (private):
  - Returns 404 if the language is missing.
  - Returns 409 if the language is already in the requested state, or if the request would deactivate the fallback locale.
  - Otherwise saves, clears translatable caches, audits `ADMIN_LOCALE_ACTIVATED` or `ADMIN_LOCALE_DEACTIVATED` with an `active` from/to change, and refreshes the overlay.
- `removeLanguage(tag, context?)`:
  - Refuses to delete the fallback locale.
  - Runs `localeRepository.deleteLocaleCascade`, clears translatable caches, audits `ADMIN_LOCALE_DELETED` with the removed entry and translation counts, and refreshes the overlay.
  - Returns `{ removedEntries, removedTranslations }`.
- `rejectFallbackLocale` (private): 409 `LOCALE_LANGUAGE_IS_FALLBACK` when the tag equals `getFallbackLocale()`.
- `clearTranslatableCaches` (private): invalidates the tags from `translatableCacheTags()` via `invalidateCacheTagsLogged`.

## Relationships
- **`../repository` (`localeRepository`)**: all persistence goes through `findByTag`, `create`, `save` and `deleteLocaleCascade`.
- **`../model`**: provides `normalizeTag` and the `LocaleDocument` type.
- **`../apps`**: `isKnownApp` backs `rejectUnknownApp`.
- **`../audit`**, **`@infrastructure/observability/audit`**, **`audit-changes`**: `localeAuditActions` names the actions, `recordAudit` emits them, and `auditChanges` computes the field diff for updates.
- **`@infrastructure/http/response`**: `generateReject` and `generateSuccess` build every return value.
- **`@infrastructure/i18n`**: `t` for error messages and `getFallbackLocale` for the fallback guard.
- **`@infrastructure/adapters/cache`**: `invalidateCacheTagsLogged` clears cached translated responses.
- **`./overlay`** (`refreshOverlayNow`) and **`./translatables`** (`translatableCacheTags`): imported by this file but not in the neighbor list. The first refreshes this worker's served-language list after changes. The second supplies the cache tags to clear.
- The shared helpers `languageNotFound` and `rejectUnknownApp` are exported for sibling services. Which siblings use them is not visible in this file.

## Notes
- Audit emission is skipped when `context` is omitted, so tests can call these functions as plain helpers.
- Activate and deactivate return 409 rather than succeeding silently when the language is already in the target state.
- Translated text is cached for an hour, so activating or deactivating a language, or deleting one, clears the translatable caches.
- Create, update and activate/deactivate all await `refreshOverlayNow()`, so the change is visible to the worker's next request without waiting for the timer.
- Duplicate-tag creation is checked up front for a clean message. A concurrent race is left to the unique index, which surfaces as E11000 and is answered 409 by the shared interpreter.
- Deleting an active language is allowed directly. Any confirmation step is left to the client.
