---
source: src/modules/locales/repository.ts
source_sha256: c3a5ad6da052b6a73ecfd45dcdd96758b47455335ca93db812a2e3831d8c6cba
context_sha256: 1b9699be357af5e0a010425c253238ff469ba801cd6c97f30c2b52bdc4de013d
generated_at: 2026-12-14T11:53:52.487838+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/repository.ts

## Purpose
Holds the queries for the two locale collections: languages (`locales`) and their translation entries (`localeentries`). It also enforces one invariant. Every write to `localeentries` goes through a function here that bumps the language's `revision` in the same transaction. Clients use `revision` to know when to re-download. It is also the `If-Match` fence for imports, so a row written before its bump would let a stale import through.

## Key elements
- **Types:** `EntryInput` (`key`, `value`), `EntryChange` (`value: string | null`, where `null` deletes the key), and `ImportCounts` (`created`, `updated`, `removed`).
- **`localeBase` / `entryBase`:** repositories built with `createRepository`.
  - `localeBase` supports exact search on `tag` and boolean search on `active`.
  - `entryBase` has one text filter over both `key` and `value`, plus exact search on `app`.
- **`findByTag`:** looks up a language by its normalized tag.
- **`listInactiveTags` / `listActiveTags`:** distinct tags of languages switched off or on, used to build the manifest and the served-language list.
- **`list`:** all languages, unpaginated and sorted by tag, with an optional scope filter.
- **`countEntriesByLocale`:** one aggregate that counts entries per locale, for frontend apps only (`frontendAppIds()`). It feeds the manifest's `entryCount`.
- **`listEntries(locale, app)`:** rows for one language and app, sorted by key so builds are byte-stable.
- **`listEntriesByApp(app)`:** every row of one app across all languages, sorted by `(locale, key)`, for the override overlay.
- **`listKeys`:** keys only, for the per-write collision check.
- **`bumpRevision`:** an atomic `$inc` of `revision` on the language, with `timestamps: false`. It returns the new value.
- **`fenceRevision`:** inside the import transaction, throws `PreconditionFailedError` if the open `If-Match` precondition no longer matches the language's `revision`. It makes no query when there is no precondition.
- **`valuesByKey`:** a key-to-value map that imports diff against.
- **`currentRevision`:** reads the revision without bumping it.
- **`createEntry`:** inserts an entry and bumps, in one transaction.
- **`saveEntryValue`:** uses a `findOneAndUpdate` with `runValidators`, then bumps. If the value is unchanged it skips both and returns the current revision.
- **`removeEntry`:** deletes an entry and bumps.
- The file continues past this point with the batch write described below. The visible part shows only its doc comment: it bumps once per batch, and not at all if nothing changed.

## Relationships
- **`./model`:** supplies the Mongoose models (`localeModel`, `localeEntryModel`, `translationModel`), the transform functions, and `normalizeTag`.
- **`./apps`:** `frontendAppIds()` restricts the entry counts to downloadable apps.
- **`@infrastructure/persistence/create-repository`:** the base CRUD/search factory.
- **`@infrastructure/persistence/versioning`:** provides `preconditionFilter` and `PreconditionFailedError` for `fenceRevision`. It also provides `fencedSave` and `rearmPrecondition`, which are imported here.
- **`@infrastructure/persistence/changes`:** `setAndUnset` is imported.
- **`@infrastructure/runtime/database`:** `withTransaction` wraps every entry write.
- **`@infrastructure/i18n`:** `canonicalLocale` and `getFallbackLocale` are imported.
- **Services:** the files under `services/` and `module.ts` are the likely callers. The visible part of this file shows no direct calls from them.

## Notes
- Entry writes must go through this file's functions. Calling the model directly would skip the revision bump.
- `bumpRevision` uses `$inc` rather than read-modify-write, so two concurrent imports produce two bumps.
- `bumpRevision` sets `timestamps: false`, so a dictionary write does not invalidate an open name-edit form's `If-Match`.
- `saveEntryValue` uses a query update instead of `save()`. The driver can re-run a transaction callback on a transient conflict, and a `save()` on an already-saved document would then be a silent no-op that still bumps.
- `listEntries` filters by app because apps share key names. Mixing apps would let the API's `generic` entries override a client's.
- `list` is unpaginated on purpose, because `findAll`'s default limit of ten would truncate it.
