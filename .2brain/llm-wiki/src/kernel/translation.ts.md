---
source: src/kernel/translation.ts
source_sha256: 557e34216ef4b4a45c966299fe1fa288612b52a6df61c29e717777f51ef83f53
context_sha256: c5d522cdf43f705346467c9cf16778be7d59e3fa40e6eade1d4868441bc3bd6c
generated_at: 2026-12-14T08:10:24.333759+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/translation.ts

## Purpose
The kernel's translation port: it defines how read paths resolve user-authored content (a note's title, a page's description) into a caller's language. It also defines how an owner's hard delete or erasure removes that entity's translation rows. The translation module registers an implementation at runtime, in the same way a sign-in module registers `AuthResolver` in `src/kernel/authentication.ts`. Kernel code, such as a `createRepository` decorator, can therefore depend on translations without importing `src/modules/*` and creating a cycle.

## Key elements
- **Types**
  - `TranslatedFields`: `Record<string, string>` of field values for one entity. An absent key means untranslated, never `""`.
  - `TranslationFieldChanges`: one locale's write in RFC 7396 style. A string sets the field, `null` clears it, and an absent key leaves it alone.
  - `TranslationOrigin`: `'machine' | 'human'`.
  - `TranslationBatch`: locale tag mapped to `{ fields, origin? }` (upsert that locale's row) or `null` (delete it).
  - `TranslationWriteSlot` and `TranslationWritePlan`: the validated output of `plan`, a list of per-locale upsert or delete slots.
- **`TranslationPort`**: the interface the translation module supplies.
  - `resolve` fetches a batch of entities' fields for a locale-candidate chain in one query, already merged most-specific-first.
  - `removeAll` deletes every locale row of the given entities and accepts an optional `ClientSession`.
  - `search` returns entity ids whose translated fields match a pre-escaped regex pattern.
  - `canPreviewDrafts` says whether a caller may read draft-language text.
  - `plan` validates a batch without writing and needs no entity id.
  - `write` applies an already-validated plan.
  - `readAll` returns every locale's row for one entity.
  - `readServed` returns only served locales (switched on, plus the fallback).
- **`registerTranslationPort(port?)`**: sets or replaces the module-level port. Calling it with no argument clears the port.
- **`resolveTranslations`**: a safe wrapper that returns an empty `Map` with no query when no port is registered or the id list is empty.
- **`removeTranslations`**: a safe wrapper that returns `0` when no port is registered or the id list is empty.
- **`searchTranslatedEntityIds`**: a safe wrapper that returns `[]` when no port is registered.
- **`previewDraftTag()`**: returns the ambient request's locale only if the locale context is flagged `preview`. Otherwise it returns `undefined`.
- **`canPreviewDraftLanguages(caller)`**: delegates to the port's `canPreviewDrafts`, and returns `false` when no port is registered.
- **`isTranslationAvailable()`**: returns whether a port is registered. Callers use it to decide whether to show language tabs and similar UI.
- **`planTranslations`**: the validate half of a write. It is referenced as the fallback path when the port is absent. Its body is not covered in the visible part of the file, so this page does not describe it.

## Relationships
- **`@infrastructure/http/response`**: supplies `fieldError`, `generateReject` and the `ResponseReject` type. `ResponseReject` is part of `plan`'s return type.
- **`@infrastructure/i18n`** (`catalog.ts`, `context.ts`, `index.ts`): supplies `t`, `getCurrentLocale`, `getFallbackLocale`, `getLocaleContext` and `localeCandidatesFor`. `previewDraftTag` reads the locale context (`preview`, `locale`). `localeCandidatesFor` stays in i18n because it is pure chain maths with no port.
- **`@infrastructure/persistence/versioning`**: `carryVersion` is imported here.
- **`@types`** (`src/types/auth-context.ts`, `src/types/index.ts`): the `Caller` type used by `canPreviewDraftLanguages`.
- **`src/kernel/middlewares/locale-preview.ts`**: binds the preview state in the locale context that `previewDraftTag` reads.
- **`src/modules/notes/services/crud.ts` and `personal-data.ts`**: notes are the example consumer of this port. They use it for translated titles and descriptions, and for removing translations on hard delete or erasure.
- **`src/app.ts`**: relates to this file through the dependency graph.
- **Tests** (`tests/unit/kernel/translation.test.ts`, `tests/unit/kernel/locale-preview.test.ts`, and the notes integration tests `capabilities.test.ts` and `service.test.ts`): exercise this file's behavior.

## Notes
- **Unregistered is valid.** With no port, every entry point degrades to a no-op (empty or zero result) rather than throwing, so unit tests that never load the translation module still work.
- **`removeAll` is for hard delete and erasure only.** It is never called for a soft delete, because a restored entity would lose its translated text. A `null` in a PATCH and a language's own delete cascade are handled inside the translation module itself.
- **`write` does not validate.** Callers must run `plan` first, or they can corrupt data. `write` also does not touch the entity's cache tag or an audit trail. The caller must write its own document first, in the same `session`, because each row is stamped with a digest of the entity's current text.
- **Draft previews are request-scoped.** `previewDraftTag` returns a value only for requests the preview middleware bound. Workers and stored snapshots (`runWithLocale`) never preview, so draft text cannot reach a message that outlives the request. `readServed` exists so those messages copy only served languages.
- **`search`'s `pattern` must already be regex-escaped** by the caller.
- **Vocabulary is kernel-owned.** `TranslationOrigin` and `TranslationBatch` mirror the translation module's contract types, so callers do not import from `src/modules/*`.
