---
source: src/infrastructure/i18n/served.ts
source_sha256: 1f949cdfef30be235132b97f625794a0bf7625b119d2e69a2af309b6362270a2
context_sha256: ae928427cef94adc1a1c68ec6ecc813b4790c221c58cfef19614665baa98428c
generated_at: 2026-12-14T07:56:24.558021+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/served.ts

## Purpose
Holds the single in-memory answer to "which languages does this deployment serve right now?", so negotiation, emails and stored snapshots all agree. A language is served if it is switched on (a deployed dictionary file or a registered row), and the fallback language always is. Switched-off languages are never selected; the fallback is used instead. State is filled by the database overlay's refresh (`./overrides`), never read from Mongo during a request. Until the first refresh lands it is empty, so only the deployed files are served.

## Key elements
- `setServedLanguages(active, inactive)` — replaces the registered languages' on/off state wholesale with one refresh's result.
- `resetServedLanguages()` — clears the registered state, so only deployed files and the fallback are served.
- `listServedLocales()` — deployed files minus switched-off tags, plus switched-on registered tags, plus the fallback. The fallback is placed **first** because `negotiator` answers a bare `*` or a missing header with the first candidate.
- `isServedLocale(tag)` — whether the canonicalised tag is in `listServedLocales()`.
- `draftLocaleFor(tag)` — returns the registered spelling of a switched-off ("draft") language that exactly matches the canonicalised tag. It never returns the fallback, and regional tags don't match their base language. Returns `undefined` otherwise.
- `hasServedDictionary(tag)` — true if the API has a deployed dictionary file for the tag and it isn't switched off.
- `servedLocaleFor(locale)` — the language to run a request, mail or snapshot in. It returns the canonical tag if it or its base language is served (`it-CH` follows `it`), otherwise the fallback.
- `dictionaryLocaleFor(locale)` — the language the API's own wording is read in: the tag if it has a served dictionary, else its base language if that has one, else the fallback.

## Relationships
- Imports `getFallbackLocale` and `listSupportedLocales` from `./catalog` (the deployed files and fallback), and `baseLanguage` and `canonicalLocale` from `./locale-tag`.
- `./overrides` populates the state through `setServedLanguages` / `resetServedLanguages` on refresh.
- The listed neighbors (locale middleware, locale preview, `frontend-link`, `context`, `index`, `personal-data`, and the unit and integration tests) are related through the dependency graph. The file itself shows only the exports above as its interface.

## Notes
- The state is a module-level variable replaced as a whole object, so a reader never sees a half-applied refresh.
- A registered language without a dictionary file is served but has no wording of its own. Its messages fall back to the fallback language key by key (via `dictionaryLocaleFor`).
- Tags are always canonicalised before comparison, so `pt-br` and `pt-BR` are treated as the same.
- A saved tag whose language was later switched off resolves to the fallback via `servedLocaleFor`.
