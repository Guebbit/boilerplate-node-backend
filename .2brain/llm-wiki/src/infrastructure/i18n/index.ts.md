---
source: src/infrastructure/i18n/index.ts
source_sha256: 746a0412a117aa7d443ece108ad6de32e87593178223dffb6e35b9450882b663
context_sha256: 846670d3b5e9dffdaf39f9b76f97094465730fe5828a715ebc3b57c065515914
generated_at: 2026-12-24T23:44:50.773415+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code imports `t` and related helpers from `@infrastructure/i18n` instead of `'i18next'`. i18next's default export is one global instance with one active language, and this file keeps that global out of the request path (see `./context`). Its docs say this is not a module barrel: a re-export that nothing imports should be removed.

## Key elements
All of these are re-exports.

- **`./catalog`**: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor` (the pure candidate-chain function), `readLocaleDictionary`, `resetSupportedLocales`.
- **`./boot`**: `bootI18n`, the shared instance startup.
- **`./long-utc-date-time`**: `longUtcDateTime`.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter`, `isWellFormedLocale`.
- **`./overrides`** (admin overlay):
  - Provider registration and availability: `registerLocaleOverrideProvider`, `isLocaleOverrideAvailable`.
  - Refresh lifecycle: `refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `resetLocaleOverrides`.
  - Types: `LocaleOverlay`, `LocaleOverrideProvider`.
- **`./served`** (which languages a request may be answered in): `setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `dictionaryLocaleFor`, `draftLocaleFor`, `hasServedDictionary`.
- **`./context`** (per-request translation):
  - `t` and `translator`.
  - Context creation: `createLocaleContext`, `createPreviewContext`.
  - Context access and scoping: `getCurrentLocale`, `getLocaleContext`, `runWithLocale`, `runWithLocaleContext`.
  - Type: `LocaleContext`.

## Relationships
The neighbor list shows files that depend on this barrel. The file contents confirm only the following:
- `src/infrastructure/http/middlewares/locale.ts` holds the `attachLocale` middleware. It does its own `Accept-Language` matching rather than using a parser from this directory, so this directory does not own that.
- Every import site uses `@infrastructure/i18n`, with the exception of the `./config` slice, which is not re-exported here and is imported per file.

## Notes
- Import `t` from here, never from `'i18next'` directly.
- Further rationale is in `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
