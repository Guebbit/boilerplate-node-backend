---
source: src/modules/locales/model.ts
source_sha256: a1e5e7c19b3f7fff1b90451e0f73db988cfaf87b187a436efc714163b95ef85a
context_sha256: c5ed4c2091d4da53e23e98d5e914016ead9bf0d6f640599cd585798a43dc8930
generated_at: 2026-12-14T11:53:05.211348+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/model.ts

## Purpose
Defines the Mongoose schemas, document/model types and small normalization helpers for the three collections behind the OVERRIDE tier of the i18n system: registered languages, per-key dictionary entries, and per-entity translations. These are runtime edits only. Nothing on the request path awaits them. `t()` reads them through an overlay that `@infrastructure/i18n` rebuilds at boot, on a timer, and after a write. If Mongo is down or a key is malformed, the overlay goes stale, but requests still resolve their own copy.

## Key elements
- `ORIGINS_MATCH_CONTRACT`: a compile-time check (`SameMembers`) that the kernel's `TranslationOrigin` and the contract's `TranslationOrigin` enum list the same members.
- `localeDisplayName`: the contract's `CreateLocaleBody.shape.name`, wrapped with `trimmedInto`. Trimming happens before the length bounds apply, so a whitespace-only name is refused at validation.
- `normalizeTag(tag)`: trims a BCP 47 tag and returns its canonical spelling (`pt-br` → `pt-BR`). It never throws. An unparseable tag comes back trimmed, and validation refuses it.
- `deriveBaseLanguage(tag)`: the lower-case primary subtag of the normalized tag (`pt-BR` → `pt`).
- `LocaleDocument`, `LocaleEntryDocument`, `TranslationDocument`: document interfaces derived from the generated `Language`, `LocaleEntry` and `Translation` types.
  - `LocaleDocument` omits `apps`, `source` and `entryCount`, which the manifest derives.
  - `TranslationDocument` omits `outdated`.
- `LocaleModel`, `LocaleEntryModel`, `TranslationModel`: the matching Mongoose `Model` types.
- `localeSchema`: the languages collection.
  - Fields: `tag`, `baseLanguage`, `name`, `nativeName`, `direction`, `active`, `revision`.
  - Unique index `locales_tag` on `tag`.
  - `revisionPlugin` is applied, and a `pre('validate')` hook derives `baseLanguage` from `tag`.
- `localeEntrySchema`: one row per (language, app, key), with fields `locale`, `app`, `key` and `value`. `value` defaults to `''`. Unique compound index `localeEntries_locale_app_key` on `{ locale, app, key }`.
- `translationSchema`: one entity's translated fields in one locale. Fields: `entityType`, `entityId`, `locale`, `fields` (Mixed), `sourceDigest`, `origin` (defaults to `human`) and `translatedBy`. The file's visible content ends partway through the index definition for this schema.

## Relationships
- `src/infrastructure/i18n/index.ts`: supplies `canonicalLocale`, `baseLanguage` and `canonicalLocaleSetter`. It also owns the overlay that reads these collections. The `locale-tag.ts` neighbor (`src/infrastructure/i18n/locale-tag.ts`) is related to the tag canonicalization.
- `src/infrastructure/http/schemas.ts`: supplies `trimmedInto`, used for `localeDisplayName`.
- `src/infrastructure/persistence/revision-plugin.ts`: `revisionPlugin` is applied to `localeSchema` to provide the edit counter behind `ETag` and `If-Match`.
- `src/infrastructure/persistence/serialize.ts`: `applySerialization` is imported here.
- `src/kernel/translation.ts`: its `TranslationOrigin` type is checked against the contract's enum.
- `src/modules/locales/repository.ts`: per the file's comments, the repository bumps `revision` on entry writes using `$inc`, hosts `deriveSourceDigest` for `sourceDigest`, and cascades entry deletion when a language is deleted.
- `src/modules/locales/services/` (`languages.ts`, `entries.ts`, `capabilities.ts`, `index.ts`): service-layer code. Per the file's comments, the service refuses an unknown `app` with 422 and validates `fields` before a write.
- `src/modules/locales/factories.ts`, `src/modules/locales/presenters.ts`, `src/modules/locales/index.ts` and `src/modules/locales/tests/factories.ts`: sibling files in the module that build on these types and schemas.

## Notes
- Locale tags are stored in canonical form through `canonicalLocaleSetter`. The unique indexes compare bytes, so `pt-BR` and `pt-br` must not become two rows.
- `baseLanguage` is always derived and never supplied. The `pre('validate')` hook does this, because `required: true` is checked at validation time. `deriveBaseLanguage` normalizes the tag itself because seeds call it directly.
- `revision` counts dictionary writes. The separate edit counter from `revisionPlugin` drives `ETag`/`If-Match`.
- `revision` has no `min: 0`. It is only changed with `$inc`, which Mongoose does not validate.
- `locale` on entries is the language `tag` as a string, not an ObjectId reference. Cascade deletion is handled in the repository.
- `app` is a plain string, not an enum, because the set of apps is configuration.
- `active: false` hides a language from every public route.
- In the compound entry index, `app` sits in the middle. Prefix queries on `{ locale }` or `{ locale, app }` are served without a separate index.
- Indexes are named explicitly, to avoid duplicate indexes when a derived name changes.
