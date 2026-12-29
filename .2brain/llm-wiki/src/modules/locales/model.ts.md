---
source: src/modules/locales/model.ts
source_sha256: 9657511d4aa974482d3a314314cf1be038e2b922616ceb2cc011d4134a39eae4
context_sha256: 6f2501610891e87613f542d4311b760e7e49e0201150eb698eb7e8699bfee501
generated_at: 2026-12-29T06:29:47.664783+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/model.ts

## Purpose
Defines the Mongoose schemas, document types, and helper functions for the locales module's runtime-edit (OVERRIDE tier) collections. These collections are never awaited on the request path. `t()` reads them only through an overlay that `@infrastructure/i18n` rebuilds at boot, on a timer, and after a write. If Mongo is down or a key is malformed, the overlay goes stale, but requests still resolve their own copy.

## Key elements
- `ORIGINS_MATCH_CONTRACT`: a compile-time check, using `SameMembers`, that the kernel's `TranslationOrigin` and the contract's `TranslationOrigin` enum list the same members.
- `localeDisplayName`: `trimmedInto(CreateLocaleBody.shape.name)`. It trims before applying the contract's bounds, so a blank name is refused at validation with a field-named error. It is shared by `post-locale.ts` and `update-locale.ts`.
- `normalizeTag(tag)`: trims a BCP 47 tag and canonicalizes it (`pt-br` → `pt-BR`). It never throws. An unparseable tag comes back trimmed, and validation refuses it.
- `deriveBaseLanguage(tag)`: returns the lower-case primary subtag of the normalized tag. The seeds call it directly, so it normalizes the tag itself.
- `LocaleDocument`, `LocaleEntryDocument`, `TranslationDocument`: document interfaces derived from the generated `Language`, `LocaleEntry`, and `Translation` types. They omit the derived fields (`id`, `etag`, `outdated`, and for languages `apps`, `source`, `entryCount`) and re-declare the dates.
- `LocaleModel`, `LocaleEntryModel`, `TranslationModel`: the matching Mongoose `Model` types.
- `localeSchema`: the languages collection.
  - Fields: `tag`, `baseLanguage`, `name`, `nativeName`, `direction`, `active`, `revision`.
  - `tag` is canonicalized by `canonicalLocaleSetter`.
  - `baseLanguage` is always derived in a `pre('validate')` hook.
  - `active: false` hides the language from every public route.
  - `revision` counts dictionary writes. It has no `min`, because the repository only moves it with `$inc`.
  - Has a unique index named `locales_tag` on `tag`.
  - Uses `revisionPlugin` for the edit counter behind the ETag and `If-Match`.
- `localeEntrySchema`: one row per (language, app, key).
  - Fields: `locale`, `app`, `key`, `value`.
  - `locale` is stored as the tag string, not an ObjectId reference.
  - `app` is a lower-cased plain string, not an enum.
  - `key` is flat and dotted.
  - `value` defaults to `''`, so untranslated rows are allowed.
  - Has a unique compound index `localeEntries_locale_app_key` on `{ locale, app, key }`.
  - Also uses `revisionPlugin`.
- `translationSchema`: one entity's translated fields in one locale.
  - Fields: `entityType`, `entityId` (a plain string), `locale`, `fields` (`Mixed`, defaulting to `{}`), `sourceDigest`, `origin` (enum from `TranslationOrigin`).
  - The visible part of the file ends partway through the `origin` field.

## Relationships
- `@api/schemas.zod` supplies `CreateLocaleBody`, which `localeDisplayName` builds on. `@types` supplies `LocaleDirection`, `TranslationOrigin`, and the `Language`, `LocaleEntry`, and `Translation` types.
- `infrastructure/http/schemas.ts` provides `trimmedInto`.
- `infrastructure/i18n/index.ts` provides `canonicalLocale`, `canonicalLocaleSetter`, and `baseLanguage`. It also builds the overlay that reads these collections.
- `infrastructure/persistence/revision-plugin.ts` provides `revisionPlugin` and `EDIT_REVISION`.
- `infrastructure/persistence/serialize.ts` provides `applySerialization`, and `versioning.ts` provides `carryVersion`, `etagOf`, and `versionOf`. All three are imported here. The visible part of the file doesn't show how they are used.
- `kernel/translation.ts` supplies the `TranslationOrigin` type checked by `ORIGINS_MATCH_CONTRACT`.
- The comments say `repository.ts` owns the `revision` bump (`bumpRevision`), the language-delete cascade over entries, and `deriveSourceDigest`.
- The comments say the services validate `translation.fields` against the `translatables` registry. They also refuse an unknown `app` with a 422 before a row is written.

## Notes
- Mongo and BCP 47 disagree about case. The unique indexes only compare bytes, so every `locale` and `tag` field goes through `canonicalLocaleSetter` to stop `pt-BR` and `pt-br` becoming two rows.
- Both `revision` (counts dictionary writes) and the `revisionPlugin` edit counter (drives ETag and `If-Match`) exist on a language, and they mean different things.
- Index names are set explicitly so that a refactor can't leave the old index in place and build a second copy.
- `baseLanguage` is derived in `pre('validate')` rather than `pre('save')`, because `required: true` is checked at validation time.
