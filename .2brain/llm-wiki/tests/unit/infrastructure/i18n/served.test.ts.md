---
source: tests/unit/infrastructure/i18n/served.test.ts
source_sha256: a6e5623ef949027f2f2a0b5a88ad313b8b12404a2c590721c9742671b1988501
context_sha256: 55b118bab6abd2605d15601ac25e7614daf55ee80562f71a93ca3a69a258b340
generated_at: 2026-12-14T13:53:48.509945+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/served.test.ts

## Purpose
Unit tests for the "served languages" behavior in `src/infrastructure/i18n/served.ts` and its effect on `./context`. The rule under test is that FE files, BE files and DB records agree on one language per request, and a switched-off language is never that one. A registered language with no deployed file is still served, but API messages fall back to the default language key by key.

## Key elements
- `languagesOf(activeTags, inactiveTags)`: helper that builds a `LocaleOverlay` with empty overrides, so a provider answer carries only language on/off state.
- `describe('the served languages')`: the main suite, which covers:
  - `listServedLocales`: the fallback comes first. Registered languages that are switched on are added, and switched-off ones are dropped. The fallback is never dropped, and tags are not duplicated.
  - Case-blind tag matching: `pt-br` matches `pt-BR`, `IT-ch` resolves to `it-CH`, and `dictionaryLocaleFor('it-ch')` returns `it`.
  - A single `refreshLocaleOverrides` call updates both copy and languages. A later refresh can switch a language off. A failing provider keeps the last good list.
  - `hasServedDictionary`: true only for a deployed file that is switched on.
  - Context behavior: `createLocaleContext`, `runWithLocale` and the ambient `t`.
  - `translator`: used for email wording outside a request.
- `describe('draft languages')`: covers `draftLocaleFor` and `createPreviewContext`.
  - `draftLocaleFor` names only a registered, switched-off language, case-insensitively. It returns `undefined` for a language that is on, an unknown tag, a regional tag of a draft, an empty tag, or the fallback.
  - `createPreviewContext` keeps the draft tag with `preview: true`, and uses fallback wording for API messages.
- Fixtures: `enTranslation` and `itTranslation`, imported from `shared/locales/*.json`, supply the expected strings.

## Relationships
- Imports everything through the `@infrastructure/i18n` barrel (`index.ts`). That includes `served.ts` (`setServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `hasServedDictionary`, `dictionaryLocaleFor`, `draftLocaleFor`, `resetServedLanguages`) and `context.ts` (`createLocaleContext`, `createPreviewContext`, `runWithLocale`, `t`, `translator`).
- `catalog.ts` supplies `listSupportedLocales`, `getFallbackLocale` and `loadLocaleResources`, which seed the i18next instance and compute expected lists.
- `overrides.ts` supplies `registerLocaleOverrideProvider`, `refreshLocaleOverrides`, `resetLocaleOverrides` and the `LocaleOverlay` type. These drive the refresh-based tests.

## Notes
- `i18next` is re-initialised in `beforeEach` because its resources are global, and a leaked bundle would make tests order-dependent. This is the same approach as `overrides.test.ts`.
- Cleanup differs by suite. The first suite unregisters the provider and calls `resetLocaleOverrides`. The draft suite calls `resetServedLanguages`.
- One test asserts that `translator('es')` for a language with no file does not make i18next log a rejection. It spies on `console.warn` and expects no calls.
- The "keeps the last good list when the provider fails" test records the intent that a Mongo hiccup must not switch a language off for visitors.
- `it-CH` keeps its own tag as `locale` when `it` is served, but folds to the fallback when `it` is switched off.
