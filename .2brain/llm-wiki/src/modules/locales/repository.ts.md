---
source: src/modules/locales/repository.ts
source_sha256: d965259afad9926dad5e07da7ffb3603b92034591843cf85dffb2797a354add0
context_sha256: dfbbfe4864e8cbbbc2e9fcbf3bcf087df0deed908b82f1c193adb8d35d09f2bc
generated_at: 2026-12-29T06:30:19.987469+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/repository.ts

## Purpose
Holds the queries for the two locale collections: languages (`localeModel`) and dictionary entries (`localeEntryModel`). It also enforces one invariant. Every write to `localeentries` goes through a function here that also bumps the language's `revision`, in the same transaction. That revision is how clients know when to re-download. It is also the `If-Match` fence for imports, so a row written before its bump would let a stale import through.

## Key elements
- **Types:** `EntryInput` (`key`, `value`), `EntryChange` (`value: string | null`, where `null` deletes the key), and `ImportCounts` (`created`, `updated`, `removed`).
- **`localeBase` / `entryBase`:** repositories built with `createRepository`.
  - `localeBase` is searchable by exact `tag` and by the `active` boolean.
  - `entryBase` has one text filter that searches both `key` and `value`, plus an exact `app` filter.
- **`findByTag`:** looks up a language after `normalizeTag`.
- **`listInactiveTags` / `listActiveTags`:** distinct tags of switched-off and switched-on languages. They are used to build the manifest and the served-language list.
- **`list`:** all languages sorted by tag. It is deliberately unpaginated, and it takes an optional scope filter.
- **`countEntriesByLocale`:** one aggregate that counts entries per locale, only for frontend apps (`frontendAppIds()`). It feeds the manifest's `entryCount`.
- **`listEntries(locale, app)`:** lean rows sorted by key, for byte-stable builds.
- **`listEntriesByApp(app)`:** every locale's rows for one app, sorted by `(locale, key)`, for the override overlay.
- **`listKeys`:** keys only, for the per-write collision check.
- **`bumpRevision(tag, session?)`:** an atomic `$inc` on `revision` that returns the new value. It uses `timestamps: false`, so a dictionary write does not count as an edit of the language.
- **`fenceRevision(tag, session)`:** reads the language row inside the import transaction and throws `PreconditionFailedError` if the open `If-Match` doesn't match `revision`. With no precondition it makes no query.
- **`valuesByKey`:** a key-to-value map that imports diff against.
- **`currentRevision`:** reads the revision without bumping it.
- **`createEntry`:** inserts an entry and bumps the revision in one `withTransaction`. It returns `{ entry, revision }`.
- **`saveEntryValue`:** changes an entry's value and bumps the revision in one transaction. If the value is unchanged, it returns the current revision with no write and no bump. Otherwise it uses `findOneAndUpdate` with `runValidators`, filtered by the `If-Match` fence on `EDIT_REVISION`. The visible part of the file ends partway through this function.

## Relationships
- **`./model`:** supplies the Mongoose models, the `apply*Transform` functions, `normalizeTag`, and the document types.
- **`./apps`:** supplies `frontendAppIds()`, used to restrict entry counts to downloadable apps.
- **`@infrastructure/persistence/create-repository`:** supplies `createRepository` and `Repository`.
- **`@infrastructure/persistence/versioning`:** supplies `preconditionFilter`, `rearmPrecondition`, `fencedSave`, and `PreconditionFailedError`, which implement the `If-Match` checks.
- **`@infrastructure/persistence/revision-plugin`:** supplies `EDIT_REVISION`, the per-entry version used in the fence.
- **`@infrastructure/persistence/changes`:** `setAndUnset` is imported, but its use isn't visible in the shown portion.
- **`@infrastructure/runtime/database`:** supplies `withTransaction`, which wraps the writes.
- **`@infrastructure/i18n`:** `canonicalLocale` and `getFallbackLocale` are imported, but their use isn't visible in the shown portion.
- **Locale services** (`services/entries.ts`, `services/keys.ts`, `services/capabilities.ts`) and **`module.ts`** are graph neighbors of this file. The shown portion doesn't show how they call it.

## Notes
- Apps share key names, so reads are always narrowed by `(locale, app)`. `(locale, app)` is a prefix of the unique index, so each is a single lookup.
- Bumps use `$inc`, not read-modify-write, so concurrent imports each produce a bump.
- `saveEntryValue` uses a query update instead of `save()` because the driver may re-run the transaction callback. It calls `rearmPrecondition()` on each run so the caller's `If-Match` is checked again.
- When the new value equals the stored one, `saveEntryValue` answers before the `If-Match` check, because the requested change is already made.
