---
source: src/infrastructure/i18n/context.ts
source_sha256: 2f36c7d46922b568cff65373b3bb787b3e924839662bc8b60a8075bdd6cf13f7
context_sha256: 1421861778d7e692a0023f88738f67cac42c133f4f6f7cf68738a56b14cbdaf9
generated_at: 2026-12-24T23:30:38.806266+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/context.ts

## Purpose
Request-scoped translation. `i18next`'s default export is one global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Work outside that chain (queues, boot-time callbacks) must bind a locale explicitly with `runWithLocale`.

## Key elements
- `LocaleContext` is the interface for what a request carries.
  - `locale` is a BCP-47 tag.
  - `t` is bound to that locale.
  - `preview?: true` is set only by a staff draft preview. It marks a switched-off language that may be read in. Nothing else sets it, so workers and snapshots can't preview.
- `translator(locale)` returns a `t` bound to one language, with no global state and no ambient store. It uses `dictionaryLocaleFor`, so a language with no wording of its own (no deployed file, or switched off) falls back to the fallback language without `supportedLngs` rejection logs. Use it when the language is known but the caller is off the request's async chain, for example email builders.
- `createLocaleContext(locale)` builds a context from `servedLocaleFor(locale)`. An unserved language becomes the fallback language, and a regional tag follows its base language. A served language without a dictionary keeps its own `locale`, and only its `t` falls back.
- `createPreviewContext(draftTag)` keeps the draft tag as `locale` instead of folding it to the fallback. It sets `preview: true`, and its `t` still falls back. The tag must be one that `draftLocaleFor` (`src/infrastructure/i18n/served.ts`) accepted.
- `runWithLocaleContext(context, callback)` runs the callback, and everything it awaits, with the context as ambient.
- `runWithLocale(locale, callback)` is a wrapper for callers that have a locale string, such as workers, jobs and tests.
- `getLocaleContext()` returns the ambient context, or `undefined` outside a request.
- `getCurrentLocale()` returns the ambient locale. If there is none, it returns `i18next.language`, then `getDefaultLocale()`.
- `t` is the ambient translate function. It uses the request's bound `t` when there is one and the global `i18next.t` otherwise. It has the same signature as `i18next`'s `t` (cast to `TFunction`), so migrating is a matter of repointing the import.

## Relationships
- It imports `getDefaultLocale` from `./catalog`.
- It imports `dictionaryLocaleFor` and `servedLocaleFor` from `./served`.
- It is documented in `docs/understand/i18n.md` (the "one language per request" section).
- The HTTP layer neighbors (`src/infrastructure/http/middlewares/locale.ts`, `src/infrastructure/http/response.ts`, `src/infrastructure/http/errors.ts`, `src/infrastructure/http/validation-messages.ts`, `src/app/error-handling.ts` and the other middlewares) are linked to it in the dependency graph. The file itself shows none of those interactions, so see those files for how they use the context.

## Notes
- `t` falls back to the global `i18next.t` outside a request. Out-of-band code therefore gets the global instance's language unless it wraps its work in `runWithLocale`.
- `locale` is what translated text is read in and what `Content-Language` reports, so `createLocaleContext` never lets an unserved language become one.
