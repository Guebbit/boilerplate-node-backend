---
source: src/infrastructure/i18n/context.ts
source_sha256: 2f36c7d46922b568cff65373b3bb787b3e924839662bc8b60a8075bdd6cf13f7
context_sha256: eb1160513e97d6b2838a310e4e5f50c8e65c52bb3d631c85f5fb746de035ccaa
generated_at: 2026-12-14T10:46:45.018391+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/context.ts

## Purpose
Provides request-scoped translation. `i18next`'s default export is a single global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.

## Key elements
- `LocaleContext` — interface with `locale` (BCP-47), `t` (bound to that locale), and an optional `preview?: true` flag. The flag is set only by a staff draft preview, so workers and snapshots can never preview.
- `translator(locale)` — returns a `t` bound to one language, using no global or ambient store. It resolves the language through `dictionaryLocaleFor`, so a language with no wording of its own gets the fallback language. Use it when the language is known but the caller is not on the request's async chain, e.g. email builders writing for a recipient.
- `createLocaleContext(locale)` — maps the input through `servedLocaleFor`, so an unserved language becomes the fallback. Returns `{ locale: served, t: translator(served) }`.
- `createPreviewContext(draftTag)` — builds a preview context that keeps the draft tag as `locale` instead of folding it to the fallback. Its `t` still falls back. Expects a tag that `draftLocaleFor` (`src/infrastructure/i18n/served.ts`) accepted.
- `runWithLocaleContext(context, callback)` — runs `callback`, and everything it awaits, with `context` as the ambient locale.
- `runWithLocale(locale, callback)` — convenience wrapper that builds the context from a locale string. Meant for workers, jobs and tests.
- `getLocaleContext()` — returns the ambient context, or `undefined` outside a request.
- `getCurrentLocale()` — returns the request's locale, else `i18next.language`, else `getDefaultLocale()`.
- `t` — the ambient translate function. It uses the request's bound `t` if present, otherwise the global `i18next.t`. It has the same signature as `i18next`'s `t` (cast to `TFunction`), so migrating is just repointing an import.

## Relationships
- Imports `getDefaultLocale` from `./catalog`, used as the last-resort fallback in `getCurrentLocale`.
- Imports `dictionaryLocaleFor` and `servedLocaleFor` from `./served`, which decide which language is served and which dictionary is used.
- Depends on `i18next` for `getFixedT`, the global `t` and `language`.
- The graph lists `src/infrastructure/http/middlewares/locale.ts` as a neighbor, along with `src/infrastructure/i18n/index.ts`. The file's own text only names the request's async chain as the consumer. The middleware presumably binds the context per request, but that is not visible here.
- Other neighbors (HTTP errors, response, validation messages, `src/app/error-handling.ts` and other middlewares) are related through the dependency graph. The file shows no direct interaction with them, but the ambient `t` is what they would call to translate in the request's language.

## Notes
- If no locale is bound, `t` and `getCurrentLocale` use the global instance. Before `i18next.init` has run, `i18next.language` is `undefined`, which is why `getDefaultLocale()` is the final fallback.
- A served language that has no dictionary file keeps its own `locale` (and so its `Content-Language`), and only its `t` falls back to the fallback language.
- Preview contexts are the only place `locale` can be a switched-off language.
- See `docs/understand/i18n.md#one-language-per-request`.
