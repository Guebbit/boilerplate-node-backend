---
source: src/infrastructure/i18n/index.ts
source_sha256: 746a0412a117aa7d443ece108ad6de32e87593178223dffb6e35b9450882b663
context_sha256: 8d19b18ded472b0c6f2c1941460d6c4bfbc9a029b7efbfe14da6fd0c5d17a489
generated_at: 2026-12-29T06:08:26.062912+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/index.ts

## Purpose
Request-scoped i18n barrel. Code imports `t` and the other i18n helpers from `@infrastructure/i18n` and never from `'i18next'` directly. i18next's default export is one global instance with one active language, and this barrel keeps that global out of the request path (see `./context`). It is not a general module barrel: a re-export that nothing imports gets removed.

## Key elements
The file only re-exports from sibling modules.

- **`./catalog`**: `getDefaultLocale`, `getFallbackLocale`, `listSupportedLocales`, `loadLocaleResources`, `localeCandidatesFor` (the pure candidate chain), `readLocaleDictionary`, `resetSupportedLocales`.
- **`./boot`**: `bootI18n`, the shared instance startup.
- **`./long-utc-date-time`**: `longUtcDateTime`.
- **`./locale-tag`**: `baseLanguage`, `canonicalLocale`, `canonicalLocaleSetter`, `isWellFormedLocale`.
- **`./overrides`** (admin overlay):
  - Provider registration: `registerLocaleOverrideProvider`, `isLocaleOverrideAvailable`.
  - Refresh lifecycle: `refreshLocaleOverrides`, `startLocaleOverrideRefresh`, `stopLocaleOverrideRefresh`, `getOverrideRefreshMs`, `resetLocaleOverrides`.
  - Types: `LocaleOverlay`, `LocaleOverrideProvider`.
- **`./served`** (which languages a request may be answered in): `setServedLanguages`, `resetServedLanguages`, `listServedLocales`, `isServedLocale`, `servedLocaleFor`, `dictionaryLocaleFor`, `draftLocaleFor`, `hasServedDictionary`.
- **`./context`** (per-request translation):
  - `t`, `translator`.
  - `createLocaleContext`, `createPreviewContext`.
  - `getLocaleContext`, `getCurrentLocale`.
  - `runWithLocale`, `runWithLocaleContext`.
  - Type: `LocaleContext`.

## Relationships
The listed neighbors, which include the HTTP middlewares, error and ID helpers, boot and rendering code, and an ops script, depend on this barrel. The file doesn't show which symbols each one imports. One neighbor is named in the header: `http/middlewares/locale.ts` (`attachLocale`) does `Accept-Language` matching itself with `request.acceptsLanguages`, not through this directory.

## Notes
- `./config` is deliberately not re-exported. Each file imports its slice directly, like every other `config.ts`.
- This directory does not own `Accept-Language` parsing. That belongs to `attachLocale`.
- It also does not own the translation port, the module-published vocabulary. That lives in `kernel/translation.ts`, the same inversion `kernel/authentication.ts` uses.
- Further rationale: `docs/understand/i18n.md#why-t-is-not-imported-from-i18next`.
