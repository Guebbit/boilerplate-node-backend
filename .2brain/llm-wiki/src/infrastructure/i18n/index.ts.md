---
source: src/infrastructure/i18n/index.ts
source_sha256: 27c82949cbf63ece03763f587aa40070e7743d3367b8620459dbbd8e5c08c367
context_sha256: 846670d3b5e9dffdaf39f9b76f97094465730fe5828a715ebc3b57c065515914
generated_at: 2026-12-14T10:46:58.900259+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code imports `t` and related helpers from `@infrastructure/i18n` instead of from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). The file contains no logic of its own, only re-exports.

## Key elements
- **`./catalog`**: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor` (the pure locale fallback chain), `readLocaleDictionary`, `resetSupportedLocales`.
- **`./boot`**: `bootI18n`, the shared instance startup.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter`, `isWellFormedLocale`.
- **`./overrides`** (admin overlay): provider registration (`registerLocaleOverrideProvider`), refresh control (`refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `resetLocaleOverrides`), `isLocaleOverrideAvailable`, and the types `LocaleOverlay` and `LocaleOverrideProvider`.
- **`./served`** (which languages a request may be answered in): `setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `dictionaryLocaleFor`, `draftLocaleFor`, `hasServedDictionary`.
- **`./context`** (per-request translation): `t`, `translator`, `createLocaleContext`, `createPreviewContext`, `getCurrentLocale`, `getLocaleContext`, `runWithLocale`, `runWithLocaleContext`, and the type `LocaleContext`.

## Relationships
The listed neighbors are consumers that import from `@infrastructure/i18n`. They include the HTTP layer (`src/infrastructure/http/errors.ts`, `src/infrastructure/http/frontend-link.ts`, `src/infrastructure/http/ids.ts`, and the `content-type`, `human-challenge`, `idempotency`, `json-depth`, `json-object` and `locale` middlewares under `src/infrastructure/http/middlewares/`), the app bootstrap and error handling (`src/app/boot-rendering.ts`, `src/app/error-handling.ts`, `src/app/process-boot.ts`), `scripts/ops/reapply-erasures.ts`, and the scenarios (`scenarios/locales.ts`, `scenarios/support/demo.ts`).

- `src/infrastructure/http/middlewares/locale.ts` (`attachLocale`) does its own `Accept-Language` matching with its own `acceptsLanguages` call on the request. This directory does not parse that header.

## Notes
- `./config` is intentionally not re-exported. Its slice is imported per file, like every other `config.ts`.
- This is not a module barrel. A re-export that nothing imports should be removed.
- The translation port, a module's published vocabulary, lives in `src/kernel/translation.ts`, not here. This is the same inversion `src/kernel/authentication.ts` uses.
- Further rationale is in `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
