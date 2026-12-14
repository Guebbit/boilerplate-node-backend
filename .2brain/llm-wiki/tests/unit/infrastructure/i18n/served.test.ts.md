---
source: tests/unit/infrastructure/i18n/served.test.ts
source_sha256: a6e5623ef949027f2f2a0b5a88ad313b8b12404a2c590721c9742671b1988501
context_sha256: 55b118bab6abd2605d15601ac25e7614daf55ee80562f71a93ca3a69a258b340
generated_at: 2026-12-14T09:10:23.663773+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/i18n/served.test.ts

## Purpose
Unit tests for the "served languages" logic in `src/infrastructure/i18n/served.ts` and how it changes the locale context in `./context`. The governing rule is that FE files, BE files and DB records agree on one language per request, and a switched-off language is never that one. A registered language with no deployed file is still served, but API messages fall back to the default language key by key.

## Key elements
- `languagesOf(activeTags, inactiveTags)`: helper that builds a `LocaleOverlay` with empty overrides and only the languages' on/off state.
- `beforeEach` / `afterEach`: re-run `i18next.init` per test with the supported locales and `loadLocaleResources()`, and clear the override provider and overrides. The resources are a global, so a leaked bundle would make tests order-dependent.
- `describe('the served languages')` groups these suites:
  - `listServedLocales`: deployed files with the fallback first, plus registered languages that are on. Switched-off languages are dropped, the fallback is never dropped, and each tag appears once.
  - Case-blind tag comparison (`isServedLocale`, `servedLocaleFor`, `hasServedDictionary`, `dictionaryLocaleFor`). Examples: `pt-br` matches `pt-BR`, and `IT-ch` becomes `it-CH`.
  - Refresh behavior via `registerLocaleOverrideProvider` and `refreshLocaleOverrides`. One refresh fills copy and languages together, a later refresh can switch a language off, and a failing provider keeps the last good list.
  - `hasServedDictionary`: true only for a deployed file that is on.
  - Context behavior via `createLocaleContext` and `runWithLocale` with the ambient `t`. A served language with no file keeps its locale but words messages in the fallback. A switched-off or unknown language folds to the fallback. A regional tag follows its served base language.
  - `translator`: used for emails outside a request. It falls back for switched-off or file-less languages, and it must not make i18next log a warning for a language it was never given.
- `describe('draft languages')`:
  - `draftLocaleFor`: names a registered switched-off language, case-insensitively. It returns `undefined` for an enabled, unknown, regional-of-draft or empty tag, and for the fallback.
  - `createPreviewContext`: keeps the draft tag with `preview: true`, where `createLocaleContext` folds it to the fallback. API wording still falls back.

## Relationships
- Imports everything under test from the `@infrastructure/i18n` barrel (`index.ts`). That barrel re-exports from `served.ts` (`setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `draftLocaleFor`, `hasServedDictionary`, `dictionaryLocaleFor`) and from `context.ts` (`createLocaleContext`, `createPreviewContext`, `runWithLocale`, `t`, `translator`).
- `catalog.ts`: provides `listSupportedLocales`, `getFallbackLocale` and `loadLocaleResources`, which are used for i18next setup and for expected values.
- `overrides.ts`: provides `registerLocaleOverrideProvider`, `refreshLocaleOverrides`, `resetLocaleOverrides` and the `LocaleOverlay` type. The tests use them to feed language on/off state through the same refresh that loads copy overrides.

## Notes
- The first `describe` resets overrides in `afterEach`. The "draft languages" block instead calls `resetServedLanguages()`.
- Setup is modeled on `overrides.test.ts`, per the header comment.
- "Stale beats a flapping list": a provider failure such as a Mongo outage must not switch a language off for visitors.
- Expected strings are read from the shared English and Italian locale JSON files (key `generic.error-unauthorized`).
- The tests use `es`, `de`, `fr` and `xx` as registered or unknown languages with no deployed file, while `it` is the deployed non-fallback language.
