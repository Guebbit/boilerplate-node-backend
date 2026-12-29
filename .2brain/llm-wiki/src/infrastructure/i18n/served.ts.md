---
source: src/infrastructure/i18n/served.ts
source_sha256: 1f949cdfef30be235132b97f625794a0bf7625b119d2e69a2af309b6362270a2
context_sha256: ae928427cef94adc1a1c68ec6ecc813b4790c221c58cfef19614665baa98428c
generated_at: 2026-12-29T05:20:39.014334+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/served.ts

## Purpose
Holds the single, in-memory answer to "which languages does this deployment serve right now?" that every part of a request shares: negotiation, emails and stored snapshots. A language is served if it is switched on (a deployed dictionary file or a registered row). The fallback language is always served. A switched-off language is never selected, and the fallback language answers instead. The state is filled by the database overlay's refresh (`./overrides`) and never read from Mongo during a request. Until the first refresh lands it is empty, so only the deployed files are served.

## Key elements
- `setServedLanguages(active, inactive)` replaces the module state with one refresh's result. It swaps the whole object, so readers never see a half-updated answer.
- `resetServedLanguages()` clears the registered-language state, so only deployed files and the fallback are served again.
- `listServedLocales()` returns the deployed files minus the switched-off ones, plus the active registered languages, plus the fallback. The fallback comes **first** because `negotiator` answers a bare `*` or a missing header with the first candidate.
- `draftLocaleFor(tag)` returns the registered spelling of a switched-off ("draft") language that the tag names exactly, or `undefined`. It ignores case, is never the fallback, and does not match a regional tag to its base language.
- `isServedLocale(tag)` says whether the canonicalised tag is in `listServedLocales()`.
- `hasServedDictionary(tag)` says whether the API has a deployed dictionary file for the tag that is not switched off. A registered language without a file is served but has no wording of its own.
- `servedLocaleFor(locale)` returns the canonical tag if it or its base language is served. Otherwise it returns the fallback.
- `dictionaryLocaleFor(locale)` returns the language the API's own wording is read in. It tries the tag, then its base language, then the fallback, using `hasServedDictionary` at each step.

## Relationships
- `./catalog` supplies `getFallbackLocale` and `listSupportedLocales`, the deployed dictionary files.
- `./locale-tag` supplies `canonicalLocale` and `baseLanguage` for tag normalisation.
- `./overrides` is the writer. Its refresh calls `setServedLanguages` and `resetServedLanguages`, as the header comment says.
- The remaining neighbors (`./index`, `./context`, the HTTP locale middleware, `frontend-link`, `locale-preview`, the notes `personal-data` service, and the tests) sit in the graph around this file. They are most likely readers of these functions, but the file content doesn't show how each one uses them.

## Notes
- State is a module-level singleton, so it is per process. Tests that touch it should call `resetServedLanguages()`.
- "Served" and "has a dictionary" are different questions. A registered, switched-on language without a file is served and gets its messages from the fallback language key by key.
- `servedLocaleFor` keeps a regional tag when only its base language is served (`it-CH` follows `it`). It does not collapse the tag to the base.
- A language that was switched off after a tag was saved resolves to the fallback.
- The fallback can be neither switched off nor deleted. `draftLocaleFor` also excludes it explicitly.
- Matching is done on canonical tags, so `pt-br` and `pt-BR` count as the same language.
