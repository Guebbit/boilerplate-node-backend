---
source: src/infrastructure/i18n/catalog.ts
generated_at: 2026-12-14T10:46:29.431004+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: it discovers dictionary files, merges them per module, and produces the resources that `i18next.init()` receives at boot. It handles files only. The database overlay in `./overrides` is applied on top of this output, in one direction. A project that moves its dictionaries edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()` return `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE` from `localeConfig()`. They read lazily, so tests can set the values after import.
- `localeCandidatesFor(locale)` returns the deduplicated chain used by resolver queries, most specific first: the canonical tag, its base language, then the fallback locale. Empty tags are filtered out.
- `listSupportedLocales()` returns `NODE_SUPPORTED_LOCALES` when set. Otherwise it returns the sorted list of locales found in the shared `shared/locales` directory. The result is memoised.
- `resetSupportedLocales()` clears the supported-locales cache and the dictionary cache. It is meant for tests.
- `registerLocaleDirectories(directories)` replaces the list of module directories that contribute dictionaries on top of the shared one, and clears the dictionary cache. It must run before `i18next.init()`.
- `readLocaleDictionary(tag)` returns one language's dictionary: the shared file plus every registered module directory, deep-merged in registration order. The result is cached per locale and returned as a `structuredClone`, so callers can mutate it safely. It is also exported for `GET /locales/:locale`.
- `loadLocaleResources()` returns every supported locale as i18next's `Resource` shape (`{ [locale]: { translation: dict } }`).
- Internal helpers:
  - `dictionaryFilesIn` and `dictionaryPathIn` map canonical tags to files in a directory.
  - `readDictionaryFile` reads and parses one file.
  - `deepMerge` merges plain objects recursively and replaces any other value.
  - `LOCALES_DIRECTORY` is the shared dictionary directory, resolved from `__dirname`.

## Relationships
- Uses `src/infrastructure/i18n/config.ts` (`localeConfig`) for the default, fallback and supported locale settings.
- Uses `src/infrastructure/i18n/locale-tag.ts` (`canonicalLocale`, `baseLanguage`) to normalise tags.
- Uses `src/infrastructure/object-guards.ts` (`isPlainObject`) in `deepMerge`.
- `src/infrastructure/i18n/overrides.ts` layers the database overlay on top of `readLocaleDictionary` output and mutates the clone it gets.
- The code comments say the module locale directories are handed in at boot and that the registration call is made by the i18n boot step (`bootI18n`, see `src/infrastructure/i18n/boot.ts`) with the enabled modules' `locales` paths. The comments also say what init reads: `loadLocaleResources()`, which resolves through `listSupportedLocales()`.
- Its comments describe `src/kernel/translation.ts` as the home of the translation port. `localeCandidatesFor` stays here because it is stateless locale-chain logic with no port or registration.

## Notes
- Dictionary files are matched by canonical tag, so a mis-cased file name such as `pt-br.json` is read as `pt-BR`. Two files that canonicalise to the same tag make `dictionaryFilesIn` throw, which refuses boot.
- A module can technically shadow a shared key, because module contributions are merged after the shared file. The comments say nothing does this and that `tests/cross-cutting/locale-namespaces.test.ts` fails if one starts.
- `readLocaleDictionary` reads the shared file with `JSON.parse` and no existence check. A locale without a shared dictionary file throws.
- The supported-locales list is cached after the first call because it is read once at init. A locale added after boot is not resolvable until init runs again.
- The `shared/locales` path is computed relative to this file, so it does not depend on `process.cwd()`.
