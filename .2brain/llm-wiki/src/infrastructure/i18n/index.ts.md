---
source: src/infrastructure/i18n/index.ts
generated_at: 2026-12-14T07:55:57.563473+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code imports `t` and related helpers from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). It contains no logic of its own and only re-exports from sibling modules.

## Key elements
All exports are re-exports:

- **`./catalog`**: translations and locale defaults.
  - Accessors: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`.
  - Resource loading: `loadLocaleResources`, `readLocaleDictionary`, `resetSupportedLocales`.
  - `localeCandidatesFor`: the pure locale fallback chain.
- **`./boot`**: `bootI18n`, the shared i18n instance startup.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter`, `isWellFormedLocale`.
- **`./overrides`**: the admin overlay.
  - Provider registration: `registerLocaleOverrideProvider`, `isLocaleOverrideAvailable`.
  - Refresh lifecycle: `refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `resetLocaleOverrides`.
  - Types: `LocaleOverlay`, `LocaleOverrideProvider`.
- **`./served`**: which languages a request may be answered in.
  - Lookups: `dictionaryLocaleFor`, `draftLocaleFor`, `servedLocaleFor`, `isServedLocale`, `hasServedDictionary`, `listServedLocales`.
  - Configuration: `setServedLanguages`, `resetServedLanguages`.
- **`./context`**: per-request translation.
  - `t` and `translator`.
  - Context creation: `createLocaleContext`, `createPreviewContext`.
  - Context access: `getCurrentLocale`, `getLocaleContext`.
  - Scoped execution: `runWithLocale`, `runWithLocaleContext`.
  - Type: `LocaleContext`.

## Relationships
The neighbor list gives dependency edges only. Based on the file's own doc comment:

- `src/infrastructure/http/middlewares/locale.ts` is named as the owner of `Accept-Language` matching, so the i18n directory does not parse that header itself.
- The HTTP, app-boot and scenario neighbors listed (`src/app/boot-rendering.ts`, `src/app/error-handling.ts`, `src/app/process-boot.ts`, the `src/infrastructure/http/` files, `scenarios/support/demo.ts`) appear in the dependency graph. The file content does not say which exports each one uses.

## Notes
- Every import site uses `@infrastructure/i18n`, with one exception: `./config`. Its slice is imported per file, like every other `config.ts`.
- The translation port (a module's published vocabulary) is deliberately not owned by this directory; the doc comment places it in `kernel/translation.ts`.
- This is not a module barrel in the general sense. A re-export that nothing imports should be removed.
- Further rationale is in `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
