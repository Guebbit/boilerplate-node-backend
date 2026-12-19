---
source: src/infrastructure/i18n/catalog.ts
source_sha256: cf3d839cdaffd0034d3a7829aa9dbdba3c988a1efc04e6a2f4a1d16c91bda95a
context_sha256: ecda768a34abbeae1735be93a7ffadf8e8d5aed14221e2ccba6af565429c7189
generated_at: 2026-12-19T06:13:50.859299+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: it finds dictionary files, merges them per locale across the shared directory and each registered module, and builds the `resources` object that `i18next.init()` receives at boot. It handles files only. The database overlay in `./overrides` layers on top of its output, in one direction. A project that changes where dictionaries live edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()`: lazily read `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE` from `localeConfig()`, so tests can set them after import.
- `localeCandidatesFor(locale)`: returns the deduplicated, non-empty chain of the exact canonical tag, its base language, then the fallback locale. It is pure locale-chain logic with no state.
- `listSupportedLocales()`: returns `NODE_SUPPORTED_LOCALES` if set, otherwise the sorted tags found in the shared locales directory. The result is memoised.
- `resetSupportedLocales()`: clears the supported-locales cache and the dictionary cache. It is meant for tests.
- `registerLocaleDirectories(directories)`: replaces the set of module directories that contribute dictionaries, and clears the dictionary cache. It must run before `i18next.init()`.
- `readLocaleDictionary(tag)`: returns the merged dictionary for one locale. The shared file is read first, then each registered directory is deep-merged on top in registration order. Each caller gets a `structuredClone` of the cached tree.
- `loadLocaleResources()`: maps every supported locale to `{ translation: readLocaleDictionary(locale) }` in i18next's `Resource` shape.
- Internal helpers:
  - `dictionaryFilesIn` maps canonical tag to file stem. It throws if two files canonicalise to the same tag, such as two differently-cased files for one Portuguese (Brazil) locale.
  - `dictionaryPathIn` returns the path of one language's file in a directory.
  - `readDictionaryFile` reads and parses one file, or returns `undefined` if the directory lacks it.
  - `deepMerge` recurses into plain objects. Any other value, including arrays, is a leaf that replaces the target.
  - `LOCALES_DIRECTORY` is `shared/locales`, resolved from `__dirname` rather than `process.cwd()`.

## Relationships
- Imports `localeConfig` from `./config` for the default, fallback and supported-locale settings.
- Imports `canonicalLocale` and `baseLanguage` from `./locale-tag` to normalise tags and build the candidate chain.
- Imports `isPlainObject` from `@infrastructure/object-guards` for the deep merge.
- `boot.ts` calls `registerLocaleDirectories` with the enabled modules' `locales` paths before init. It also supplies the resources through `loadLocaleResources`. Modules never import into infrastructure, so paths are handed in at boot.
- `overrides.ts` layers the database overlay on top of `readLocaleDictionary` output. It mutates the copy it receives, which the per-caller clone makes safe.
- `src/kernel/translation.ts` holds the translation port. `localeCandidatesFor` deliberately stays here rather than moving to that file.
- `GET /locales/:locale` uses `readLocaleDictionary` so it serves the merged result.

## Notes
- Files are matched by canonical tag, so a lower-cased file name such as `pt-br` is read as `pt-BR`. Two files naming the same language refuse boot.
- Module dictionaries can shadow shared keys because of the layering order, but none do. `tests/cross-cutting/locale-namespaces.test.ts` fails if one starts.
- Supported locales are cached because `i18next.init()` reads the list once. A locale added after boot is not resolvable until init runs again.
- `dictionaryPathIn` re-lists the directory on every call. The merged result is cached per locale after the first read.
- `readLocaleDictionary` reads the shared file with no existence guard, so a locale without a shared file throws from `readFileSync`.
