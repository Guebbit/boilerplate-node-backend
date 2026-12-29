---
source: src/infrastructure/i18n/catalog.ts
source_sha256: fc2363bdcdbef73cf9e3807f7100709312c2d78f0ade2bb58555da8066229a21
context_sha256: 86bb29c2ac87766414bdd8aa534f705da48ce20bea08a62e99622381044c1db9
generated_at: 2026-12-29T06:08:18.873435+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: it finds dictionary files, merges them per module, and builds the `resources` object that `i18next.init()` receives at boot. It handles files only. The database overlay in `./overrides` layers on top of this module's output, and the dependency runs one way. A project that moves its dictionaries edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()` return `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE` from `localeConfig()`. They read the config lazily, so tests can set the values after import.
- `localeCandidatesFor(locale)` returns the deduplicated chain `[canonical tag, base language, fallback locale]`, most specific first, with empty tags removed. It is pure locale arithmetic with no port or registration.
- `listSupportedLocales()` returns `NODE_SUPPORTED_LOCALES` when set. Otherwise it returns the sorted canonical tags of the files in the shared locales directory. The result is memoised.
- `resetSupportedLocales()` clears the supported-locales cache and the dictionary cache. It exists for tests.
- `registerLocaleDirectories(directories)` replaces the set of module directories that contribute dictionaries and clears the dictionary cache. It must run before `i18next.init()`.
- `readLocaleDictionary(tag)` returns the shared dictionary for the canonicalised tag, with each registered module directory deep-merged on top. The merged result is cached per locale, and every caller gets a `structuredClone`. It throws if no shared file carries the language. `GET /locales/:locale` uses it.
- `loadLocaleResources()` builds `{ [locale]: { translation: dictionary } }` for every supported locale, in the shape `init()` expects.
- Internal helpers:
  - `dictionaryFilesIn` maps canonical tag to file stem. It throws when two files canonicalise to the same tag, for example `pt-br.json` and `pt-BR.json`.
  - `dictionaryPathIn` resolves one language's file path in a directory.
  - `readDictionaryFile` reads and parses one file, or returns `undefined`.
  - `deepMerge` recurses into plain objects. Any other value, including arrays, is a leaf that the source replaces.
  - `LOCALES_DIRECTORY` is `shared/locales`, resolved from `__dirname` rather than `process.cwd()`.

## Relationships
- Reads `NODE_DEFAULT_LOCALE`, `NODE_FALLBACK_LOCALE` and `NODE_SUPPORTED_LOCALES` through `localeConfig` in `./config`.
- Uses `canonicalLocale` and `baseLanguage` from `./locale-tag` to normalise tags.
- Uses `isPlainObject` from `@infrastructure/object-guards` in `deepMerge`.
- `./boot` (`bootI18n`) calls `registerLocaleDirectories` with the enabled modules' `locales` paths, then hands `loadLocaleResources()` to i18next init.
- `./overrides` layers database overrides over the dictionaries returned by `readLocaleDictionary`. The caller-owned clone is what lets it mutate the result safely.
- Other i18n files (`index.ts`, `served.ts`, `context.ts`), the locale middleware, and consumers such as account emails sit in the same graph. Their exact imports of this module are not visible in this file.
- `kernel/translation.ts` holds the translation port. The file's comments explain why `localeCandidatesFor` stays here rather than moving there.

## Notes
- Modules can shadow shared keys, because module dictionaries merge on top of the shared one in registration order. Nothing is meant to do so, and `tests/cross-cutting/locale-namespaces.test.ts` is documented as failing if one starts.
- `infrastructure` cannot import modules, so directories are injected at boot, following the same inversion as `registerAuditSink`.
- Both caches are process-lifetime. A locale added after boot is not resolvable until `i18next.init()` runs again.
- `dictionaryFilesIn` re-reads the directory listing on every call. It is not cached, but `readLocaleDictionary` caches the merged result.
