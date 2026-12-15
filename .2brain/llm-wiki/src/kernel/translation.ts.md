---
source: src/kernel/translation.ts
generated_at: 2026-12-14T11:05:36.816383+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/translation.ts

## Purpose
The kernel's "translation port": a hook through which read paths resolve user-authored content (a note's title, a page's description) into a caller's language, and through which an owner's hard delete or erasure removes that entity's translation rows. The kernel declares the port and the translation module (`src/modules/locales`) registers an implementation at startup. This lets decorators over `createRepository` depend on translation without importing `src/modules/*`, which would risk a dependency cycle. It follows the same pattern as `AuthResolver` in `kernel/authentication.ts`, which a sign-in module registers.

## Key elements
- **Types**
  - `TranslatedFields`: field name to string for one entity. An absent key means untranslated, never `""`.
  - `TranslationFieldChanges`: one locale's write in RFC 7396 style. A string sets the field, `null` clears it, and an absent key leaves it alone.
  - `TranslationOrigin`: `'machine' | 'human'`.
  - `TranslationBatch`: locale tag to `{ fields, origin? }` (upsert) or `null` (delete that locale).
  - `TranslationWriteSlot` / `TranslationWritePlan`: the validated output of `plan`, a list of per-locale upsert or delete slots. A slot carries no `origin`.
- **`TranslationPort`** is the interface the module supplies:
  - `resolve`: batch lookup of translated fields in one query over the caller's locale candidate chain, with an optional `draftTag`.
  - `removeAll`: removes every locale's rows for the given entities, optionally inside a `ClientSession`.
  - `search`: returns entity ids whose translated fields match an already regex-escaped pattern.
  - `canPreviewDrafts`: whether a caller may read draft-language text.
  - `plan`: validates a batch against the module's collection and the registry's declared fields without writing. It takes no entity id, so it works before the entity exists.
  - `write`: applies an already-validated plan, with no validation and no cache-tag or audit handling.
  - `readAll`: every locale's row for one entity, used for editor language tabs.
  - `readServed`: the same, limited to served languages plus the fallback.
- **`registerTranslationPort(port?)`** sets or replaces the module-level port. Calling it with no argument unregisters.
- **Safe wrappers** that degrade gracefully when no port is registered:
  - `resolveTranslations`: empty map.
  - `removeTranslations`: 0.
  - `searchTranslatedEntityIds`: `[]`.
  - `canPreviewDraftLanguages`: `false`.
  - `isTranslationAvailable`: whether a port is registered.
  - `resolveTranslations` and `removeTranslations` also short-circuit on an empty id list.
- **`previewDraftTag()`** returns the ambient request's locale if the locale context is flagged `preview`, otherwise `undefined`.
- **`planTranslations`** is the validate half of a write. It is referenced in the docs as falling back to the default language when nothing is registered. The rest of the file is not shown here.

## Relationships
- **`@infrastructure/i18n`** (`index.ts`, `catalog.ts`, `context.ts`): this file imports `t`, `getCurrentLocale`, `getFallbackLocale`, `getLocaleContext` and `localeCandidatesFor`. `previewDraftTag` reads the locale context. `localeCandidatesFor` deliberately stays in i18n as pure locale-chain maths, with no port.
- **`@infrastructure/http/response`**: supplies `fieldError`, `generateReject` and the `ResponseReject` type. `plan` can return a `ResponseReject`.
- **`@infrastructure/persistence/versioning`**: `carryVersion` is imported.
- **`@types`** (`auth-context.ts`): the `Caller` type used by `canPreviewDrafts`.
- **`src/modules/locales`** (`module.ts`, `model.ts`): the translation module that implements the port and registers it from its `onRegistered`. Its model's contract enum for origin is held equal to `TranslationOrigin`.
- **`src/kernel/middlewares/locale-preview.ts`**: binds the preview flag in the locale context that `previewDraftTag` reads.
- **`src/modules/notes/services/crud.ts` and `personal-data.ts`** and the notes integration tests: consumers of the read, write and removal entry points, for example hard delete and erasure calling `removeTranslations`.
- **`src/app.ts`**: related through the dependency graph. The wiring itself is not visible in this file.

## Notes
- `removeAll` is the only removal shape on the port. A `null` in a PATCH and a language's own delete cascade run inside the translation module against its own repository.
- `removeAll` is for hard deletes and erasure only, never soft deletes. A restored entity must keep its translations.
- `write` never validates. Skipping `plan` first can corrupt data. The caller must write its own document first, in the same `session`, because each translation row is stamped with a digest of the entity's current text.
- Workers and stored snapshots run under `runWithLocale`, which never carries `preview`, so draft text cannot leak into messages that outlive the request.
- Unregistered is a valid state, for example in unit tests. Callers never need to branch on whether translation is wired up.
