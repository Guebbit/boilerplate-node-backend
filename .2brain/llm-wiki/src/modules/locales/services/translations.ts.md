---
source: src/modules/locales/services/translations.ts
source_sha256: 09d650f97dd06405fb208a16692999fcf3a99a7dd5ccf2ab27fad9b955f7552d
context_sha256: ecb0fc7b52fb23b64ec4fa9f1c94f3a09fd83d8151ff79994b6d70aa617782dc
generated_at: 2026-12-14T11:54:54.909549+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/services/translations.ts

## Purpose
The translator's entry point for an entity's non-default-language text. It reads every locale an entity has and validates and applies PATCH/PUT writes. It is generic over whatever the `translatables` registry declares. It never writes the entity's own collection except to stamp it edited, because the entity's own text is the default language and only the other languages are stored as rows.

## Key elements
- `EntityTranslationsResult`: the wire shape for the GET/PUT/PATCH admin endpoints. It holds `entityType`, `entityId`, `source` (the default-language text), `translations` (already wire-shaped, so controllers don't call `.toJSON()`) and `fields` (the field names the registry declares).
- `entityNotFoundError(entityType, entityId)`: exported. It builds the 404 error item (`LOCALE_ENTITY_NOT_FOUND`). Controllers use the same item for malformed ids, so the two cases look identical.
- `planSlot` (internal): validates one locale slot and returns a `PlannedWrite` or a 422 rejection. The checks are:
  - The default language is refused, including `null`.
  - `null` becomes a `delete`.
  - The locale must exist in the `locales` collection.
  - The fields must be non-empty and declared.
  - The values must pass the entity's own `fieldRules` (zod `safeParse`).
  - A valid slot becomes an `upsert`, with `origin` defaulting to `'human'`.
- `planTranslationWrites` (internal): the pre-flight half of a write, with no entity id. It resolves the target through `translatableTarget` (404 for an unknown `entityType`) and canonicalizes the locale keys. It plans each slot in turn and returns the first rejection, or `{ target, planned }`.
- `writePlannedTranslations` (internal): applies an already-validated plan. It never validates and doesn't touch the cache tag or audit trail, so the caller owns both. It deletes rows for `delete` slots. For upserts it looks up the stored row and compares it with the new text. A row whose own text changes, or is new, is stamped with the digest of the entity's current source text. A row re-sent unchanged keeps its stored digest.
- `withCanonicalKeys`, `isRejection`, `slotRejection`, `declaredFields` and `entityTypeUnknown`: small internal helpers for key normalization, rejection narrowing and error construction.
- The file also imports `invalidateCacheTagsLogged`, `carryVersion`, `rearmPrecondition`, `withTransaction`, `recordAudit` and `localeAuditActions`. The visible part uses none of them, but they point to the update flow that comes later in the file, `updateEntityTranslations`, which the code comments describe as owning the cache tag and audit trail.

## Relationships
- `../repository` (`localeRepository`, `translationRepository`, `deriveSourceDigest`): used to look up locales and to read, delete and compare translation rows.
- `./translatables` (`translatableTarget`) and `src/kernel/registry.ts` (`TranslatableTarget`): resolve an `entityType` to its `fieldRules` and `sourceOf`.
- `src/kernel/translation.ts`: supplies the `TranslationBatch`, `TranslationWritePlan` and `TranslationWriteSlot` types, for batches that internal callers pass in.
- `src/infrastructure/i18n` (`t`, `canonicalLocale`, `getFallbackLocale`): message lookup, locale-key canonicalization and the default-language check.
- `src/infrastructure/http/response.ts`: builds the `ResponseReject` and `ResponseSuccess` results and the `fieldError` items.
- `src/infrastructure/object-guards.ts`: `stripUndefined` and `fillOmittedWithNull`.
- `src/infrastructure/adapters/cache.ts`, `src/infrastructure/persistence/versioning.ts`, `src/infrastructure/runtime/database.ts`, `src/infrastructure/observability/audit.ts` and `src/modules/locales/audit.ts`: imported for cache invalidation, version and precondition handling, transactions and audit recording.
- `src/modules/locales/controllers/get-entity-translations.ts`: presumably a consumer of this service. It is a graph neighbor, but the visible code doesn't show the call.

## Notes
- The whole batch is validated before anything is written, so a rejected slot never leaves a partial edit.
- Locale keys are canonicalized (`EN` becomes `en`, `pt-br` becomes `pt-BR`) before they are compared.
- Inactive languages are deliberately writable, so translations can be drafted. The read paths drop their rows until the language goes live.
- Unknown `entityType` returns 404 (`LOCALE_ENTITY_TYPE_UNKNOWN`). Validation failures return 422 with `details.field` paths such as `locale` or `locale.field`.
- Skipping `planTranslationWrites` before `writePlannedTranslations` can corrupt data.
