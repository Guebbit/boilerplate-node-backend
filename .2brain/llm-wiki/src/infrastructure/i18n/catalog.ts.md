---
source: src/infrastructure/i18n/catalog.ts
source_sha256: cf3d839cdaffd0034d3a7829aa9dbdba3c988a1efc04e6a2f4a1d16c91bda95a
context_sha256: 05269d1d25eeae55e2804d1347f2dc20057ad12feff4358cb3c7703c77b53585
generated_at: 2026-12-24T23:30:25.482864+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: locating dictionary files, merging the shared dictionary with per-module contributions, and producing the `resources` that `i18next.init()` receives at boot. It covers files only. The database overlay in `./overrides` layers on top of this output, in one direction. A project that changes where dictionaries live edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()` read `NODE_DEFAULT_LOCALE` / `NODE_FALLBACK_LOCALE` from `localeConfig()` lazily, so tests can set them after import.
- `localeCandidatesFor(locale)` returns the deduplicated chain `[canonical tag, base language, fallback locale]`, most specific first, with empty tags removed. It is pure locale-chain logic with no state.
- `listSupportedLocales()` returns `NODE_SUPPORTED_LOCALES` if set. Otherwise it returns the sorted canonical tags of the files in the shared `shared/locales` directory. The result is memoised.
- `resetSupportedLocales()` clears the supported-locales cache and the dictionary cache. It is meant for tests.
- `registerLocaleDirectories(directories)` replaces the set of module directories that contribute dictionaries and clears the dictionary cache. It must run before `i18next.init()`.
- `readLocaleDictionary(tag)` returns one language's merged dictionary: the shared file first, then each registered module directory deep-merged on top. It caches the merged tree and returns a `structuredClone` per caller. `GET /locales/:locale` uses it.
- `loadLocaleResources()` maps every supported locale to `{ translation: readLocaleDictionary(locale) }`, which is the shape i18next's `resources` option expects.
- Internal helpers:
  - `dictionaryFilesIn` maps canonical tag to file stem for a directory.
  - `dictionaryPathIn` resolves one language's file path.
  - `readDictionaryFile` parses one file.
  - `deepMerge` merges plain objects recursively. Any other value, including arrays, is replaced by the source.
  - `LOCALES_DIRECTORY` is the shared locales directory, resolved from `__dirname` rather than `process.cwd()`.

## Relationships
- Reads its settings (`NODE_DEFAULT_LOCALE`, `NODE_FALLBACK_LOCALE`, `NODE_SUPPORTED_LOCALES`) through `localeConfig()` in `./config`.
- Uses `canonicalLocale` and `baseLanguage` from `./locale-tag` to normalise tags.
- Uses `isPlainObject` from `@infrastructure/object-guards` in `deepMerge`.
- `./boot` (`bootI18n`) calls `registerLocaleDirectories` with the enabled modules' `locales` paths. The output of `loadLocaleResources` is what gets passed to i18next at init.
- The overrides layer in `./overrides` mutates the copy that `readLocaleDictionary` returns.
- The module comment points to `docs/understand/i18n.md#two-tiers-and-they-never-merge` for the design rationale.
- `src/kernel/translation.ts` holds the translation port. `localeCandidatesFor` stays here because it has no state and no module to answer it.

## Notes
- Module directories are passed in at boot because `infrastructure` sits below the modules and cannot import them.
- A module can technically shadow a shared key, since registration order decides collisions. The file says nothing is meant to collide, and `tests/cross-cutting/locale-namespaces.test.ts` fails if one does.
- File names are matched by canonical tag, so a mis-cased file name such as `pt-br.json` is read as `pt-BR`. Two files that canonicalise to the same tag make `dictionaryFilesIn` throw, which refuses boot.
- The supported-locales list is cached because i18next reads it once at init. A locale added after boot is not resolvable until `init()` runs again.
- `readLocaleDictionary` throws if the shared dictionary file is missing, since it reads a fallback path directly. Module contributions are optional.
- Files are never re-read in a running process. The dictionary cache is only cleared by `registerLocaleDirectories` or `resetSupportedLocales`.
