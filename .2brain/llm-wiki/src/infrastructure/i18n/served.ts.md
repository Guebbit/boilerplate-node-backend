---
source: src/infrastructure/i18n/served.ts
source_sha256: 1f949cdfef30be235132b97f625794a0bf7625b119d2e69a2af309b6362270a2
context_sha256: e48d9a9875b932915aac4e58a53d9d99f2fdb1899970daa2df136835a59684b4
generated_at: 2026-12-24T23:31:27.762988+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/served.ts

## Purpose
Defines which languages the deployment currently serves, as the single list that negotiation, emails and stored snapshots all use. A language is served when it is switched on, either as a deployed dictionary file or as a registered row. The fallback language is always served. Switched-off languages are never selected, and the fallback language answers instead. The state is held in memory and filled by the database overlay's refresh in `./overrides`. It is never read from Mongo during a request. Until the first refresh lands the state is empty, so only the deployed files are served.

## Key elements
- `setServedLanguages(active, inactive)` replaces the registered languages' on/off state with the result of one refresh. It swaps in a whole new object, so readers never see a half-updated state.
- `resetServedLanguages()` clears the registered state. Only the deployed files and the fallback are served again.
- `listServedLocales()` returns the deployed files minus the switched-off ones, plus the active registered languages, plus the fallback. The fallback comes first because `negotiator` answers a bare `*` or a missing header with the first candidate.
- `isServedLocale(tag)` checks whether a tag is in `listServedLocales()`, compared in canonical form (`pt-br` is the same as `pt-BR`).
- `draftLocaleFor(tag)` returns the registered spelling of a switched-off language that the tag names, or `undefined`. It never returns the fallback and matches the exact tag, so a regional tag is not its base language's draft.
- `hasServedDictionary(tag)` is true when a deployed dictionary file exists for the tag and the tag is not switched off. A registered language without a file is served but has no wording of its own.
- `servedLocaleFor(locale)` returns the canonical tag if it or its base language is served, and the fallback otherwise. For example, `it-CH` follows `it`.
- `dictionaryLocaleFor(locale)` returns the language the API's own wording is read in: the tag if it has a served dictionary, else its base language if that has one, else the fallback.

## Relationships
- Imports `getFallbackLocale` and `listSupportedLocales` from `./catalog` for the fallback language and the deployed dictionary files.
- Imports `baseLanguage` and `canonicalLocale` from `./locale-tag` for tag normalisation.
- `./overrides` (the database overlay refresh) is the documented source of the state, through `setServedLanguages` and `resetServedLanguages`.
- `docs/understand/i18n.md` is the linked design doc, in the section `#one-language-per-request`.
- Tests cover it in `tests/unit/infrastructure/i18n/served.test.ts`.
- Other graph neighbors are `src/infrastructure/http/middlewares/locale.ts`, `src/kernel/middlewares/locale-preview.ts`, `src/infrastructure/i18n/context.ts`, `src/modules/notes/services/personal-data.ts`, `src/infrastructure/http/frontend-link.ts`, and their tests. They are related through the dependency graph, but the file content doesn't show how they use it.

## Notes
- The module-level `served` state is process-local and mutable. Tests or callers that need a clean slate should call `resetServedLanguages()`.
- The fallback cannot be switched off or deleted. `draftLocaleFor` explicitly excludes it, and `listServedLocales` always includes it.
- A served language does not necessarily have its own dictionary. Use `hasServedDictionary` or `dictionaryLocaleFor` to tell the two apart.
