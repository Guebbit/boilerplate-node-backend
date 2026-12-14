---
source: src/infrastructure/i18n/catalog.ts
generated_at: 2026-12-14T07:55:24.520399+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: it discovers dictionary files, merges the shared dictionary with per-module contributions, and builds the `resources` object that is handed to the i18n library at boot. It handles files only. The database overlay in `./overrides` layers on top of this output, in one direction. A project that moves its dictionaries edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()` read `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE` lazily through `localeConfig()`, so tests can set them after import.
- `localeCandidatesFor(locale)` returns the deduplicated chain `[canonical tag, base language, fallback locale]`, with empty tags dropped. It is pure locale-chain logic with no state.
- `listSupportedLocales()` returns `NODE_SUPPORTED_LOCALES` when set. Otherwise it returns the sorted list of locale tags found in the shared locales directory. The result is memoised.
- `resetSupportedLocales()` clears the supported-locales cache and the dictionary cache. It is meant for tests.
- `registerLocaleDirectories(directories)` replaces the set of extra module directories and clears the dictionary cache.
- `readLocaleDictionary(tag)` returns the merged dictionary for one locale: the shared file first, then each registered directory deep-merged on top. It is cached per locale and returns a `structuredClone` on every call, so callers can mutate the result safely. It is exported for `GET /locales/:locale`.
- `loadLocaleResources()` returns `{ [locale]: { translation: dictionary } }` for every supported locale, in the shape the i18n library's init expects.
- Internal helpers:
  - `dictionaryFilesIn` and `dictionaryPathIn` map canonical tags to `<stem>.json` files.
  - `readDictionaryFile` reads one directory's file for a locale, or returns `undefined` when the directory has none.
  - `deepMerge` recurses only when both sides are plain objects. Any other value is a leaf that the source replaces.
  - `LOCALES_DIRECTORY` is `shared/locales`, resolved from `__dirname` rather than `process.cwd()`.

## Relationships
- Imports `localeConfig` from `./config` for the default, fallback and supported locales.
- Imports `canonicalLocale` and `baseLanguage` from `./locale-tag` for tag normalisation.
- Imports `isPlainObject` from `@infrastructure/object-guards` for `deepMerge`.
- `./boot` is documented in the source as calling `registerLocaleDirectories` with the enabled modules' `locales` paths before the i18n library is initialised.
- `./overrides` layers the database overlay on top of this file's output. Per the source comments, it mutates the clone that `readLocaleDictionary` returns.
- `GET /locales/:locale` uses `readLocaleDictionary` so it serves the merged result.
- `src/kernel/translation.ts` holds the translation port. `localeCandidatesFor` stays here instead of moving there because it is stateless and has no module to answer it.

## Notes
- File names are matched by canonical tag, so a lower-cased file such as `pt-br.json` is read as `pt-BR`. Two files that canonicalise to the same tag differing only in case throw an error rather than let the file system pick a winner.
- Module dictionaries can shadow shared keys, and registration order decides who wins a collision. The source says nothing is meant to collide, and `tests/cross-cutting/locale-namespaces.test.ts` fails if something does.
- `listSupportedLocales()` is cached because the i18n library's init reads it once at boot. A locale added after boot is not resolvable until init runs again.
- `registerLocaleDirectories` must run before the i18n library's init. `infrastructure` cannot import modules, so their paths are passed in at boot.
- `readLocaleDictionary` reads the shared file synchronously and does not guard against its absence. A supported locale with no shared file fails in `readFileSync`.
