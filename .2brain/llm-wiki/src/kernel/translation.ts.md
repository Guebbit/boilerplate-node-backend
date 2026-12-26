---
source: src/kernel/translation.ts
source_sha256: 557e34216ef4b4a45c966299fe1fa288612b52a6df61c29e717777f51ef83f53
context_sha256: 190f89aaa141baf50e6a13d2dc3ccfa2730d7f9dc281cb6adbb9d2892085cd09
generated_at: 2026-12-24T23:50:16.948558+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/translation.ts

## Purpose
The kernel's "translation port": the hook through which read paths resolve user-authored content (a note's title, a page's description) into the caller's language. It also lets an owner's hard delete or erasure remove that content's translation rows. The translation module registers an implementation at startup, as a sign-in module does for `AuthResolver` in `src/kernel/authentication.ts`. Decorators over `createRepository` can then depend on the port without importing `src/modules/*`, which avoids import cycles.

## Key elements
- **Types**
  - `TranslatedFields`: field name to string. An absent key means untranslated, never an empty string.
  - `TranslationFieldChanges`: RFC 7396-style write. A string sets the field, `null` clears it, and an absent key leaves it alone.
  - `TranslationOrigin`: `'machine' | 'human'`.
  - `TranslationBatch`: locale tag to `{ fields, origin? }` (upsert) or `null` (delete).
  - `TranslationWriteSlot` and `TranslationWritePlan`: the validated plan, a list of per-locale `upsert` or `delete` slots.
- **`TranslationPort`**: the interface the translation module supplies.
  - `resolve`: batch lookup over a locale-candidate chain, merged so the most specific field wins. It takes an optional `draftTag`.
  - `removeAll`: deletes every locale row of the given entities, optionally inside a `ClientSession`.
  - `search`: returns entity ids whose translated fields match an already regex-escaped pattern.
  - `canPreviewDrafts`: whether the caller may read draft-language text.
  - `plan`: validates a batch without writing and without needing an entity id.
  - `write`: applies a validated plan.
  - `readAll`: every locale's fields for one entity, for admin form tabs.
  - `readServed`: the same, limited to served languages (switched on, plus the fallback).
- **`registerTranslationPort(port?)`**: sets or replaces the module-level port. Calling it with no argument clears the port.
- **`resolveTranslations`**: returns an empty map without querying when no port is registered or the id list is empty.
- **`removeTranslations`**: returns 0 without querying when no port is registered or the list is empty.
- **`searchTranslatedEntityIds`**: returns `[]` when no port is registered.
- **`previewDraftTag()`**: returns the ambient locale only when the locale context is flagged `preview`.
- **`canPreviewDraftLanguages(caller)`**: returns `false` when no port is registered.
- **`isTranslationAvailable()`**: true once a port is registered.
- **`planTranslations`**: the validate half of a write, referenced in the docs. Its body is not visible in the part of the file shown here.

## Relationships
- **`@infrastructure/i18n`** (`catalog.ts`, `context.ts`, `index.ts`): this file imports `t`, `getCurrentLocale`, `getFallbackLocale`, `getLocaleContext` and `localeCandidatesFor` from it. `previewDraftTag` reads the locale context. `localeCandidatesFor`, the pure locale-chain logic, deliberately stays in the i18n package.
- **`@infrastructure/http/response`**: provides `fieldError`, `generateReject` and the `ResponseReject` type. `plan` can return a `ResponseReject`.
- **`@infrastructure/persistence/versioning`**: `carryVersion` is imported here.
- **`@types`** (`auth-context.ts`): supplies the `Caller` type used for preview permission checks.
- **`src/modules/locales/*`** (`model.ts`, `module.ts`): the translation/locales module is the intended implementer and registrant of the port. Its model's origin enum is kept equal to `TranslationOrigin`.
- **`src/kernel/middlewares/locale-preview.ts`**: binds the preview locale context that `previewDraftTag` reads.
- **`src/modules/notes/services/crud.ts` and `personal-data.ts`**: note services are consumers, for resolving, writing and removing translations on hard delete or erasure. The notes integration tests (`capabilities.test.ts`, `service.test.ts`) cover them.
- **`src/app.ts`**: a graph neighbour of this file. The visible content doesn't show how the two interact.

## Notes
- Removal is only exposed for owner hard delete or erasure. It is never called for a soft delete, because a restored entity would lose its translations. Removing a `null` field in a PATCH and cascading a language's delete are handled inside the translation module itself.
- `plan` is deliberately separate from `write`. `write` does not validate, so skipping `plan` can corrupt data. `write` also does not touch cache tags or audit trails, so the caller owns both.
- `write` stamps each row with a digest of the entity's text as it stands, so the caller must write its own document first, in the same `session`.
- Unregistered is a valid state. Unit tests that never load the translation module get no-ops rather than errors.
- Draft previews apply only to the request that bound the preview context. Workers and stored snapshots (`runWithLocale`) never expose draft text.
- Search `pattern` must be regex-escaped by the caller.
