---
source: src/infrastructure/i18n/context.ts
source_sha256: 2f36c7d46922b568cff65373b3bb787b3e924839662bc8b60a8075bdd6cf13f7
context_sha256: eb1160513e97d6b2838a310e4e5f50c8e65c52bb3d631c85f5fb746de035ccaa
generated_at: 2026-12-29T05:20:01.440446+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/context.ts

## Purpose
Provides request-scoped translation. `i18next`'s default export is a single global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.

## Key elements
- `LocaleContext` — interface with `locale` (BCP-47), a `t` bound to it, and an optional `preview?: true`. Only a staff draft preview sets `preview`, so workers and snapshots can never preview.
- `translator(locale)` — returns a `t` bound to one language, using no global and no ambient store. A language with no wording of its own (no deployed file, or switched off) is bound to the fallback language. Use it when the language is known but the caller is off the request's async chain, for example email builders resolving copy for a recipient.
- `createLocaleContext(locale)` — resolves the locale through `servedLocaleFor` and returns `{ locale, t }`. An unserved language becomes the fallback language. A regional tag follows its base language. A served language with no dictionary file keeps its `locale`, and only its `t` falls back.
- `createPreviewContext(draftTag)` — keeps the draft tag as `locale` instead of folding it to the fallback. Its `t` still falls back. It sets `preview: true`.
- `runWithLocaleContext(context, callback)` — runs `callback` and everything it awaits with `context` as the ambient locale.
- `runWithLocale(locale, callback)` — wraps `runWithLocaleContext` and `createLocaleContext` for callers that have a locale string, such as workers, jobs and tests.
- `getLocaleContext()` — returns the ambient context, or `undefined` outside a request.
- `getCurrentLocale()` — returns the ambient locale, else `i18next.language`, else `getDefaultLocale()`.
- `t` — the ambient translate function. It uses the request's bound `t` when there is one and the global `i18next.t` otherwise. It has the same signature as `i18next`'s `t`, via a cast.

## Relationships
- Imports `getDefaultLocale` from `./catalog`.
- Imports `dictionaryLocaleFor` and `servedLocaleFor` from `./served`. That file is not in the neighbor list, but `createPreviewContext` references its `draftLocaleFor`.
- Wraps the global `i18next` instance (`getFixedT`, `language`, `t`).
- The neighbors include `./index` in the i18n folder, `http/middlewares/locale.ts`, `http/validation-messages.ts`, `http/errors.ts`, `http/response.ts` and `app/error-handling.ts`. These are likely consumers of the ambient `t` or locale. The visible content only shows the exports they could use, not how they use them.

## Notes
- `locale` in a context is what translated text is read in and what `Content-Language` reports. That is why unserved languages are folded to the fallback in `createLocaleContext`.
- The `t` export is meant as a drop-in replacement for `i18next`'s `t`, so migrating means repointing the import.
- Docs: `docs/understand/i18n.md#one-language-per-request`.
