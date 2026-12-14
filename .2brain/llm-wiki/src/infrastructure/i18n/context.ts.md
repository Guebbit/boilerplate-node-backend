---
source: src/infrastructure/i18n/context.ts
source_sha256: 2f36c7d46922b568cff65373b3bb787b3e924839662bc8b60a8075bdd6cf13f7
context_sha256: eb1160513e97d6b2838a310e4e5f50c8e65c52bb3d631c85f5fb746de035ccaa
generated_at: 2026-12-14T07:55:43.528129+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/context.ts

## Purpose
Provides request-scoped translation. `i18next`'s default export is one global instance with one active language, so overlapping requests in different languages would interleave. This file binds a `t` per language with `getFixedT` and carries it down the request's async chain with `AsyncLocalStorage`. Out-of-band work (queues, boot-time callbacks) is outside that chain and must bind a locale explicitly with `runWithLocale`.

## Key elements
- `LocaleContext` — interface with `locale` (BCP-47), a `t` bound to it, and an optional `preview?: true`. Only a staff draft preview sets `preview`, so workers and snapshots never preview.
- `translator(locale)` — returns a `t` bound to one language, using no global or ambient store. A language with no dictionary of its own (no deployed file, or switched off) is bound to the fallback language. Use it when the language is known but the caller is off the request's async chain, e.g. email builders resolving copy for a recipient whose language differs from the requester's.
- `createLocaleContext(locale)` — resolves the locale through `servedLocaleFor`. An unserved language becomes the fallback language. A served language without a dictionary file keeps its own `locale`, and only its `t` falls back.
- `createPreviewContext(draftTag)` — builds a context that keeps the draft tag as `locale` instead of folding it to the fallback, and sets `preview: true`. Its `t` still falls back.
- `runWithLocaleContext(context, callback)` — runs `callback`, and everything it awaits, with `context` as the ambient locale.
- `runWithLocale(locale, callback)` — wrapper that builds the context from a locale string. Meant for workers, jobs and tests.
- `getLocaleContext()` — returns the ambient context, or `undefined` outside a request.
- `getCurrentLocale()` — returns the ambient locale, else `i18next.language`, else `getDefaultLocale()`.
- `t` — the ambient translate function. It uses the request's bound `t` if there is one, otherwise the global `i18next.t`. It has the same signature as `i18next`'s `t`, so repointing an import is the whole migration.

## Relationships
- Imports `getDefaultLocale` from `./catalog` (`src/infrastructure/i18n/catalog.ts`) for the final fallback in `getCurrentLocale`.
- Imports `dictionaryLocaleFor` and `servedLocaleFor` from `./served`. `createPreviewContext` also references `draftLocaleFor` from that file in its docs.
- Wraps the global `i18next` instance (`getFixedT`, `language`, `t`).
- The HTTP-layer neighbors (`src/infrastructure/http/middlewares/locale.ts`, `src/infrastructure/http/response.ts`, `src/infrastructure/http/errors.ts`, `src/infrastructure/http/validation-messages.ts`, `src/app/error-handling.ts` and similar) are related to it in the dependency graph. The file itself shows no code that calls them or that they call.

## Notes
- The context's `locale` is used both for reading translated text and for `Content-Language`. That is why unserved languages are folded to the fallback in `createLocaleContext`.
- `t` is cast to `TFunction` because `TFunction`'s overloads can't be satisfied by a single arrow function.
- `getCurrentLocale` has an `eslint-disable` for a type assertion. `i18next.language` is typed `string` but is `undefined` until `init` has run.
- See `docs/understand/i18n.md#one-language-per-request` for the design background.
