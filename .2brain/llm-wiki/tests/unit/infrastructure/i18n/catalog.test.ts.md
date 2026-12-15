---
source: tests/unit/infrastructure/i18n/catalog.test.ts
source_sha256: a8e0011e4faaac347acb2a0759a1dbe26f09c380ef7c3680e209e502654462d6
context_sha256: c2ead524348250a7de081cbca9ed19204f1d9de8ce02bfdfcd4e736ca3c39c47
generated_at: 2026-12-14T13:52:59.886527+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/catalog.test.ts

## Purpose
Unit tests for the i18n catalog: how locale dictionaries are discovered, merged per module, cached, and shaped for `i18next.init()`. It also covers how a requested locale expands into a candidate chain. The most important guarded behavior is that the supported-locale list is cached, so it cannot drift from the resources i18next registered at init.

## Key elements
- **`locale discovery`**
  - Lists every dictionary in `shared/locales` (expects at least `en` and `it`).
  - Honours `NODE_SUPPORTED_LOCALES` (e.g. `'en, it ,'` gives `['en', 'it']`), then resets the cache in `finally`.
  - Checks that the list is cached: changing the env var to `kl` after the first call does not change the result.
  - `readLocaleDictionary('it')` carries the shared JSON verbatim and layers module namespaces on top. It asserts `users` explicitly so a dropped contribution fails.
  - `loadLocaleResources()` returns `{ en: { translation }, it: { translation } }`.
  - Dictionaries are found regardless of `process.cwd()`. The test does `chdir('/')` and restores the directory afterwards.
- **`the merged dictionary cache`**
  - Each read returns an equal but not identical object.
  - Mutating one result does not leak into the next read.
  - `registerLocaleDirectories([dir])` picks up new directories.
  - A dictionary file whose name is mis-cased (an upper-case `EN` base name) is read as language `en`.
  - Two files in one directory that name the same language, differing only in case, throw `/same language \(en\)/`.
- **`localeCandidatesFor`**
  - Builds the chain exact, base, fallback: `it-CH` gives `['it-CH', 'it', 'en']`.
  - Does not repeat a base tag or the fallback.
  - Canonicalizes tags: `IT-ch` gives `it-CH`.
  - Handles a region-tagged fallback: `pt-BR` with fallback `pt-BR` gives `['pt-BR', 'pt']`.

## Relationships
- Imports `listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor`, `readLocaleDictionary` and `resetSupportedLocales` from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`).
- Imports `@infrastructure/i18n/catalog` (`src/infrastructure/i18n/catalog.ts`) directly inside isolated-module tests, to get a fresh module copy and call `registerLocaleDirectories`.
- Uses `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`) to set `NODE_SUPPORTED_LOCALES` and `NODE_FALLBACK_LOCALE`.
- Compares results against the real `shared/locales/{en,it}.json` and `@modules/users/locales/{en,it}.json`.

## Notes
- The isolated-module tests write temporary directories under `os.tmpdir()` and remove them in `finally`. They use a fresh catalog copy because the shared one holds the directories the app registered.
- The cache test does not reset `NODE_SUPPORTED_LOCALES` afterwards, so it relies on the test environment setup to restore the env.
- `NODE_FALLBACK_LOCALE` is set to `en` in a `beforeEach` for the `localeCandidatesFor` tests.
