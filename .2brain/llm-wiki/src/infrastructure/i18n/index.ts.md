---
source: src/infrastructure/i18n/index.ts
generated_at: 2026-12-19T04:39:26.328352+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code imports `t` and the other i18n helpers from `@infrastructure/i18n` and never from `'i18next'` directly. The i18next default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). The file only re-exports. It defines no logic of its own.

## Key elements
- **`./catalog`**: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor` (the pure fallback chain), `readLocaleDictionary`, `resetSupportedLocales`.
- **`./boot`**: `bootI18n`, the shared instance startup.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter`, `isWellFormedLocale`.
- **`./overrides`** (admin overlay): provider registration (`registerLocaleOverrideProvider`), refresh control (`refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`), availability and reset (`isLocaleOverrideAvailable`, `resetLocaleOverrides`), and the types `LocaleOverlay` and `LocaleOverrideProvider`.
- **`./served`** (which languages a request may be answered in): `setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `dictionaryLocaleFor`, `draftLocaleFor`, `hasServedDictionary`.
- **`./context`** (per-request translation): `t`, `translator`, `runWithLocale`, `runWithLocaleContext`, `getCurrentLocale`, `getLocaleContext`, `createLocaleContext`, `createPreviewContext`, and the type `LocaleContext`.

## Relationships
The graph lists these neighbors as related to this file through the dependency graph:
- `src/app/boot-rendering.ts`, `src/app/process-boot.ts`, `src/app/error-handling.ts`: app-level files. Their imports are not visible here, so the exact symbols they use are not stated in this file.
- `src/infrastructure/http/middlewares/locale.ts`: the file header says `attachLocale` in this middleware does its own `Accept-Language` matching. This directory does not parse `Accept-Language`.
- Other HTTP files (`errors.ts`, `frontend-link.ts`, `ids.ts`, and the `content-type`, `human-challenge`, `idempotency`, `json-depth`, `json-object`, `origin` and `upload` middlewares) and `scenarios/support/demo.ts` are related through the graph. This file does not show which exports they use.

## Notes
- Every import site uses `@infrastructure/i18n`, except `./config`, which is imported per file like other `config.ts` slices. `./config` is not re-exported here.
- A re-export that nothing imports should be removed. The file says it is not a module barrel.
- The translation port, meaning a module's published vocabulary, lives in `kernel/translation.ts` and is not owned by this directory. It follows the same inversion as `kernel/authentication.ts`.
- Further background is in `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
