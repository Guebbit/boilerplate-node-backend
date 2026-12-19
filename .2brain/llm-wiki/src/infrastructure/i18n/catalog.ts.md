---
source: src/infrastructure/i18n/catalog.ts
generated_at: 2026-12-19T04:39:13.079124+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: finding dictionary files, merging them per locale, and producing the `resources` that `i18next.init()` receives at boot. It reads files only. The database overlay in `./overrides` layers on top of this output, and the dependency never runs the other way. A project that moves its dictionaries edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()` return `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE` from `localeConfig()`. They read lazily, so a test can set the values after import.
- `localeCandidatesFor(locale)` returns the chain a resolver query walks, most specific first: canonical tag, base language, then the fallback locale. The result is deduplicated and has empty tags removed.
- `listSupportedLocales()` returns `NODE_SUPPORTED_LOCALES` when it is set. Otherwise it returns the sorted tags of the JSON files in the shared locales directory. The result is memoised.
- `resetSupportedLocales()` clears the supported-locales cache and the dictionary cache. It is meant for tests.
- `registerLocaleDirectories(directories)` replaces the set of module directories that contribute dictionaries on top of the shared one, and clears the dictionary cache.
- `readLocaleDictionary(tag)` returns one language's merged dictionary. It loads the shared file, then deep-merges each registered directory's file in registration order. The merged tree is cached per canonical locale, and every caller gets a `structuredClone`. It is also exported for `GET /locales/:locale`.
- `loadLocaleResources()` returns every supported locale as `{ [locale]: { translation: dictionary } }`, in i18next's `Resource` shape.
- Private helpers:
  - `dictionaryFilesIn` and `dictionaryPathIn` find dictionary files by canonical tag.
  - `readDictionaryFile` reads and parses one file.
  - `deepMerge` merges dictionaries recursively.
  - `LOCALES_DIRECTORY` is the shared directory.

## Relationships
- `src/infrastructure/i18n/config.ts` supplies `localeConfig()` with the default, fallback and supported-locales settings.
- `src/infrastructure/i18n/locale-tag.ts` supplies `canonicalLocale` and `baseLanguage` for tag normalisation.
- `src/infrastructure/object-guards.ts` supplies `isPlainObject`, which `deepMerge` uses.
- `src/infrastructure/i18n/boot.ts` (`bootI18n`) is documented here as the caller of `registerLocaleDirectories` with the enabled modules' `locales` paths. It must do so before i18next is initialised, which reads `loadLocaleResources()`.
- `src/infrastructure/i18n/overrides.ts` layers database overrides over this file's output. The comments say it mutates the clones returned by `readLocaleDictionary`.
- `src/kernel/translation.ts` holds the translation port. `localeCandidatesFor` stays here because it is stateless locale-chain logic with no port or registration.

## Notes
- File names are matched by canonical tag, so a file named in lowercase such as `pt-br.json` is read as `pt-BR`. Two files that canonicalise to the same tag throw an error at lookup, so boot fails.
- `LOCALES_DIRECTORY` is resolved from `__dirname` (`../../../shared/locales`), not `process.cwd()`. It is therefore the same under the entry point, Jest or migrations.
- Module dictionaries can technically shadow shared keys, and registration order decides collisions. The comments say nothing should collide and that `tests/cross-cutting/locale-namespaces.test.ts` fails if something does.
- The supported-locales list is cached because i18next reads it once at boot. A locale added afterwards is not resolvable until i18next is initialised again.
- `readLocaleDictionary` reads the shared file with a plain `readFileSync`. A locale with no shared file therefore throws, while a missing module file is skipped.
