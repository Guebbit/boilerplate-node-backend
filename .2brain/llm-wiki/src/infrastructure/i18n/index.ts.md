---
source: src/infrastructure/i18n/index.ts
source_sha256: 27c82949cbf63ece03763f587aa40070e7743d3367b8620459dbbd8e5c08c367
context_sha256: 6f34d5b20c1e861a1fe47969feeb20f43668d442b4b09f81fa22730f675a7b3c
generated_at: 2026-12-29T05:20:08.690591+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code imports `t` from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). It re-exports the catalog, locale-tag helpers, admin overrides, served-language logic, per-request context and boot.

## Key elements
All of these are re-exports. The file defines no logic of its own.

- **`./catalog`**: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`, `loadLocaleResources`, `readLocaleDictionary`, `resetSupportedLocales`, and the pure `localeCandidatesFor` fallback chain.
- **`./boot`**: `bootI18n`, which starts up the shared i18n instance.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter`, `isWellFormedLocale`.
- **`./overrides`** (admin overlay):
  - Provider registration: `registerLocaleOverrideProvider`, `isLocaleOverrideAvailable`.
  - Refresh lifecycle: `refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `resetLocaleOverrides`.
  - Types: `LocaleOverlay`, `LocaleOverrideProvider`.
- **`./served`** (which languages a request may be answered in): `setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `dictionaryLocaleFor`, `draftLocaleFor`, `hasServedDictionary`.
- **`./context`** (per-request translation):
  - Translation: `t`, `translator`.
  - Locale access: `getCurrentLocale`.
  - Context creation: `createLocaleContext`, `createPreviewContext`, `getLocaleContext`.
  - Running code in a locale: `runWithLocale`, `runWithLocaleContext`.
  - Type: `LocaleContext`.

## Relationships
The listed neighbors (boot, error handling, and the HTTP errors, response, middlewares and frontend-link modules) sit around this barrel in the dependency graph. The file shows no specific call-level interaction with them. Two boundaries are stated in its header:
- `Accept-Language` matching is not done here. `attachLocale` in `http/middlewares/locale.ts` does it with its own `request.acceptsLanguages` call.
- The translation port, meaning a module's published vocabulary, lives in `kernel/translation.ts`. It uses the same inversion as `kernel/authentication.ts`.

## Notes
- Every import site uses `@infrastructure/i18n`, except `./config`. Its slice is imported per file, like every other `config.ts`.
- This is not a module barrel. A re-export that nothing imports should be removed.
- Further rationale is in `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
