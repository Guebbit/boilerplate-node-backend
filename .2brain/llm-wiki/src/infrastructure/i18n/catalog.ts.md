---
source: src/infrastructure/i18n/catalog.ts
source_sha256: fc2363bdcdbef73cf9e3807f7100709312c2d78f0ade2bb58555da8066229a21
context_sha256: 36f2bee1c85d59bf377e0fa0a17a0e8011b1b50c06608b1898f6aa3aacabbc9a
generated_at: 2026-12-29T05:19:53.682635+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/catalog.ts

## Purpose
Defines where translations come from: it finds dictionary files, merges them per module, and produces the resources `i18next.init()` receives at boot. It reads files only. The database overlay in `./overrides` layers on top of this output and never feeds back into it. A project that moves its dictionaries edits only this file.

## Key elements
- `getDefaultLocale()` / `getFallbackLocale()`: lazy reads of `NODE_DEFAULT_LOCALE` and `NODE_FALLBACK_LOCALE` from `localeConfig()`. A test can set them after import. The fallback is the locale used for a missing key.
- `localeCandidatesFor(locale)`: returns the deduplicated chain `[canonical tag, base language, fallback locale]`, most specific first, with empty tags removed. It is pure locale-chain logic.
- `listSupportedLocales()`: returns `NODE_SUPPORTED_LOCALES` when set. Otherwise it returns the sorted canonical tags of the shared `*.json` files. The result is memoised.
- `resetSupportedLocales()`: clears the supported-locales cache and the dictionary cache. It is meant for tests.
- `registerLocaleDirectories(directories)`: replaces the set of module directories that contribute dictionaries, in registration order, and clears the dictionary cache. It must run before `i18next.init()`.
- `readLocaleDictionary(tag)`: returns one language's merged dictionary, which is the shared file plus each registered module's file deep-merged on top. The merge is read from disk once per locale and cached. Each caller gets a `structuredClone`. It throws if no shared file exists for the language. It is exported for `GET /locales/:locale`.
- `loadLocaleResources()`: builds the i18next `Resource` as `{ [locale]: { translation: dictionary } }` for every supported locale.
- Private helpers:
  - `dictionaryFilesIn` maps canonical tag to file stem and throws if two files canonicalise to the same tag.
  - `dictionaryPathIn` resolves a locale to a file path.
  - `readDictionaryFile` reads and parses one file.
  - `deepMerge` merges plain objects recursively. Any other value, including arrays, is a leaf that the source replaces.
- `LOCALES_DIRECTORY`: `shared/locales`, resolved from `__dirname` rather than `process.cwd()`.

## Relationships
- Uses `./config` (`localeConfig`) for the default, fallback and supported locales.
- Uses `./locale-tag` (`canonicalLocale`, `baseLanguage`) to normalise tags and file names.
- Uses `@infrastructure/object-guards` (`isPlainObject`) in `deepMerge`.
- `./boot` (`bootI18n`) supplies the enabled modules' `locales` paths through `registerLocaleDirectories`. This is done by injection because `infrastructure` cannot import modules.
- The `loadLocaleResources` output goes to `i18next.init()`.
- `./overrides` layers database overrides on top of what `readLocaleDictionary` returns.
- The locale-chain helper `localeCandidatesFor` stays here instead of in the `kernel/translation.ts` port because it has no state and no registration.

## Notes
- File names are matched by canonical tag, so `pt-br.json` is read as `pt-BR`. Two files for the same language fail boot.
- Module contributions can shadow shared keys because they are layered on top. Nothing does, and `tests/cross-cutting/locale-namespaces.test.ts` fails if one starts.
- `listSupportedLocales` is cached on purpose. i18next reads the list once at boot, so a later refresh could offer a language it was never given.
- `dictionaryFilesIn` rescans the directory on each call, so `readDictionaryFile` does a directory listing every time it runs. The merged result is cached per locale, which limits how often this happens.
