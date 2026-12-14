---
source: tests/unit/infrastructure/i18n/catalog.test.ts
source_sha256: 46b4960a143c61e58ced0f4ed3aec82f2eaa3d0c9f3da43b3c73b0d63b17c808
context_sha256: c2ead524348250a7de081cbca9ed19204f1d9de8ce02bfdfcd4e736ca3c39c47
generated_at: 2026-12-14T09:09:36.371612+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/catalog.test.ts

## Purpose
Unit tests for the i18n catalog layer: locale discovery, merging of the shared and per-module dictionaries, the resource shape handed to `i18next.init()`, the merged-dictionary cache, and the locale candidate chain. It exists to lock in that the supported-locale list is cached so it cannot drift from what i18next registered.

## Key elements
- **`locale discovery`** suite:
  - Lists `en` and `it` from `shared/locales`.
  - Honours `NODE_SUPPORTED_LOCALES` (trimming spaces and empty entries) after `resetSupportedLocales()`.
  - Checks that the list is cached: changing the env var afterwards does not change the result.
  - `readLocaleDictionary('it')` carries the shared JSON through and layers module namespaces such as `notes` on top.
  - `loadLocaleResources()` produces `{ en: { translation }, it: { translation } }`.
  - Shared dictionaries are found even after `process.chdir('/')`, because resolution is by module location rather than cwd.
- **`the merged dictionary cache`** suite:
  - Each read returns an equal but not identical object.
  - Mutating one result does not leak into the next read.
  - Uses `jest.isolateModulesAsync` with a fresh `@infrastructure/i18n/catalog` and temp directories to test `registerLocaleDirectories`: newly registered directories are picked up, a dictionary file whose name is mis-cased (written by the test in a temp directory) is found by its canonical tag `en`, and two files naming one language throw `/same language \(en\)/`.
- **`localeCandidatesFor`** suite, with `NODE_FALLBACK_LOCALE=en`:
  - `it-CH` gives `['it-CH', 'it', 'en']`.
  - Base tags and the fallback are not repeated.
  - Tags are canonicalised, so `IT-ch` gives `it-CH`.
  - A region-tagged fallback is not duplicated: `pt-BR` gives `['pt-BR', 'pt']`.

## Relationships
- Tests `src/infrastructure/i18n/catalog.ts`. It imports the public API (`listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor`, `readLocaleDictionary`, `resetSupportedLocales`) from `@infrastructure/i18n`, and imports `catalog` directly in the isolated-module tests to call `registerLocaleDirectories`.
- `src/infrastructure/i18n/index.ts` is the barrel the tests import through.
- `tests/support/environment.ts` supplies `setEnvironment`, which sets `NODE_SUPPORTED_LOCALES` and `NODE_FALLBACK_LOCALE`.
- Expected values come from the real `shared/locales/{en,it}.json` and `@modules/notes/locales/{en,it}.json`.

## Notes
- The tests that change `NODE_SUPPORTED_LOCALES` call `resetSupportedLocales()` in a `finally` block to avoid leaking state. The caching test sets `NODE_SUPPORTED_LOCALES=kl` and has no reset, so it depends on the cache already being populated.
- The isolated-module tests are needed because the shared module instance holds the directories the app registered. Each one removes its temp directory in `finally`.
- A comment points to `served.test.ts` for the separate case of a registered language that has no file (it is served with the fallback's wording).
