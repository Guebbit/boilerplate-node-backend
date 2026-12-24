---
source: src/infrastructure/i18n/index.ts
source_sha256: 27c82949cbf63ece03763f587aa40070e7743d3367b8620459dbbd8e5c08c367
context_sha256: c21278e5f96ccb93751cbe6dddfdba8afc710de9578fbd183632d9b2f74e2f67
generated_at: 2026-12-24T23:30:52.092127+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code should import `t` and the other i18n helpers from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is a single global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). The file contains no logic of its own and only re-exports from sibling modules.

## Key elements
- **`./catalog`**: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor`, `readLocaleDictionary` and `resetSupportedLocales`. These cover translations and the pure locale fallback chain.
- **`./boot`**: `bootI18n`, which starts up the shared instance.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter` and `isWellFormedLocale`, for locale-tag handling.
- **`./overrides`** (admin overlay):
  - Provider registration: `registerLocaleOverrideProvider`, `isLocaleOverrideAvailable`.
  - Refresh and reset: `refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `resetLocaleOverrides`.
  - Types: `LocaleOverlay`, `LocaleOverrideProvider`.
- **`./served`** (which languages a request may be answered in): `setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `dictionaryLocaleFor`, `draftLocaleFor` and `hasServedDictionary`.
- **`./context`** (per-request translation):
  - Translation: `t`, `translator`.
  - Locale access: `getCurrentLocale`, `getLocaleContext`.
  - Context creation: `createLocaleContext`, `createPreviewContext`.
  - Scoped execution: `runWithLocale`, `runWithLocaleContext`.
  - Type: `LocaleContext`.

## Relationships
The neighbor list gives dependency-graph links to `src/app/boot-rendering.ts`, `src/app/error-handling.ts`, `src/app/process-boot.ts`, `scenarios/support/demo.ts` and several files under `src/infrastructure/http/`. These include `errors.ts`, `frontend-link.ts`, `ids.ts` and the middlewares `content-type`, `human-challenge`, `idempotency`, `json-depth`, `json-object`, `locale`, `origin` and `upload`. The file content itself only says that:
- `src/infrastructure/http/middlewares/locale.ts` does the `Accept-Language` matching itself (in `attachLocale`), so this directory does not own it.

## Notes
- Every import site uses `@infrastructure/i18n`, with one exception: the directory's config slice is imported per file, like every other `config.ts`. It is intentionally not re-exported here.
- A re-export that nothing imports should be removed, because this is not a module barrel.
- The translation port, meaning a module's published vocabulary, is not owned by this directory. It lives in a separate kernel module.
- More background is in `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
