---
source: src/infrastructure/i18n/served.ts
source_sha256: 1f949cdfef30be235132b97f625794a0bf7625b119d2e69a2af309b6362270a2
context_sha256: ff130b48a5e6b7e9557fa5f32213fe45d38e2e84fb4c4db86228ffd9e2213e84
generated_at: 2026-12-14T10:47:44.668051+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/served.ts

## Purpose
Holds the single, in-memory answer to "which languages does this deployment serve right now?", so negotiation, emails and stored snapshots all agree. A language is served if it is switched on (a deployed dictionary file or a registered row), and the fallback language is always served. A switched-off language is never selected. Requests answer in the fallback language instead. The state is filled by the database overlay's refresh (`./overrides`) and is never read from Mongo during a request. Until the first refresh it is empty, so only the deployed files are served.

## Key elements
- `setServedLanguages(active, inactive)`: replaces the registered languages' on/off state with one refresh's result. The state is swapped as a whole object.
- `resetServedLanguages()`: clears the registered state, so only the deployed files and the fallback are served.
- `listServedLocales()`: returns the deployed files minus the switched-off tags, plus the active registered tags, plus the fallback, deduplicated. The fallback is placed first.
- `draftLocaleFor(tag)`: returns the registered spelling of a switched-off language (never the fallback) that the tag names, or `undefined`. The comparison is case-blind after canonicalisation. It is an exact-tag match, so a regional tag is not its base language's draft.
- `isServedLocale(tag)`: checks whether the canonicalised tag is in `listServedLocales()`.
- `hasServedDictionary(tag)`: true when a deployed dictionary file exists for the tag and it is not switched off. A registered language without a file is served but has no wording of its own.
- `servedLocaleFor(locale)`: returns the canonical tag if it or its base language is served, otherwise the fallback. For example, `it-CH` follows `it`.
- `dictionaryLocaleFor(locale)`: returns the language the API's own wording is read in. It tries the tag, then its base language, then the fallback, using `hasServedDictionary` at each step.

## Relationships
- Imports `getFallbackLocale` and `listSupportedLocales` from `src/infrastructure/i18n/catalog.ts`, which supply the fallback and the deployed dictionary files.
- Imports `baseLanguage` and `canonicalLocale` from `src/infrastructure/i18n/locale-tag.ts` to normalise tags.
- `src/infrastructure/i18n/overrides.ts` is named in the module docs as the source of the state: its refresh is what calls `setServedLanguages`.
- The graph neighbours include the locale middlewares (`src/infrastructure/http/middlewares/locale.ts`, `src/kernel/middlewares/locale-preview.ts`), `src/modules/locales/controllers/get-locales.ts`, `src/modules/notes/services/personal-data.ts` and `src/infrastructure/i18n/context.ts`, plus the unit and integration tests. This file does not itself show how they use it. They sit on the language-selection path that this module's own docs describe.
- Covered by `tests/unit/infrastructure/i18n/served.test.ts`.

## Notes
- The state is module-level and mutable. `setServedLanguages` and `resetServedLanguages` replace it wholesale, and tests presumably need to reset it.
- Candidate order matters. The fallback comes first in `listServedLocales()` because `negotiator` answers a bare `*`, or a missing header, with the first candidate it is offered.
- The fallback can be neither switched off nor deleted. `draftLocaleFor` explicitly excludes it.
- `servedLocaleFor` can return a regional tag whose base language is served even though the regional tag itself is not. By contrast, `dictionaryLocaleFor` returns only a tag that has a served dictionary file.
