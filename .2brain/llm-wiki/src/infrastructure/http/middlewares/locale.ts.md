---
source: src/infrastructure/http/middlewares/locale.ts
source_sha256: 84a92b7ecc72b19028bde4ea45da6a5f10b13f67962d5022ae381727299489b4
context_sha256: 99642fc6a841ad9ea9112b92a25d0f645acc3b59473c9ca37981e4fe730360f6
generated_at: 2026-12-14T07:51:59.280870+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/locale.ts

## Purpose
Express middleware that negotiates the request's language from `Accept-Language` once, before routing, and exposes the result both explicitly (`request.locale`, `request.t`) and ambiently via AsyncLocalStorage, so services, repositories and Zod thunks can import `t` from `@infrastructure/i18n` without holding the request. It also sets `Content-Language` and `Vary: Accept-Language` on responses, except for language-neutral reads.

## Key elements
- `attachLocale(request, response, next)`: the middleware. It builds a locale context from the negotiated locale and sets `request.locale` and `request.t`. It labels the response, or records the locale for later if the route is language-neutral. It then calls `runWithLocaleContext(context, next)`.
- `negotiateLocale` (private): calls `request.acceptsLanguages(...listServedLocales())` and falls back to `getFallbackLocale()` when nothing matches. The fallback is listed first among the served locales, so a bare `*` or a missing header resolves to it.
- `setLanguageNeutralReads(declared)`: replaces the list of language-neutral path matchers with `/config` plus the modules' declared OpenAPI-style templates. Each `{name}` becomes `[^/]+`. It is called once at module load with `[]`, so `/config` is recognised before any module declares.
- `isLanguageNeutral(request)`: true for GET or HEAD requests whose path, with any trailing slash stripped, matches a listed pattern.
- `labelNeutralRefusal(response)`: adds `Content-Language` and `Vary` to a refusal on a language-neutral read, using the locale stashed earlier. It does nothing for any other response.
- `labelWithLocale` (private): sets `Content-Language` and `Vary: Accept-Language`.
- `unlabelledLocales` (private): a `WeakMap<Response, string>` holding the locale of language-neutral responses.

## Relationships
- `src/infrastructure/i18n/index.ts`: supplies `createLocaleContext`, `getFallbackLocale`, `listServedLocales` and `runWithLocaleContext`. The context and served-locale internals live in `context.ts` and `served.ts`, and the translation catalog in `catalog.ts`.
- `src/infrastructure/http/response.ts`: `rejectResponse` calls `labelNeutralRefusal`. The `WeakMap` choice mirrors its `doNotRetryResponses`.
- `src/app.ts`: mounts `attachLocale` before the routes.
- The translation module's `onRegistered` calls `setLanguageNeutralReads` with the modules' `languageNeutralReads`.
- `tests/unit/infrastructure/http/middlewares/locale.test.ts` covers the middleware. `tests/integration/language-neutral-routes.test.ts` keeps each module's `languageNeutralReads` list equal to its `languageNeutral` routes.

## Notes
- Language-neutral reads get no `Content-Language` or `Vary` on success, since the body has no words in it. Refusals are translated, so `labelNeutralRefusal` adds both.
- The neutral list lives here rather than as a route flag because `attachLocale` runs before routing and cannot know which route will match. A header set that early could not be stripped later.
- A `WeakMap` is used instead of `response.locals` because `rejectResponse` is called with hand-built response stubs that have no `locals`.
- `GET /config` is language-neutral but is not cached in Redis. Every module-declared neutral read is a `languageNeutral` `setCache` route.
- Switched-off or unknown language tags behave like no header at all and fall back.
- The code does not reimplement `Accept-Language` parsing. It relies on Express `acceptsLanguages` for q-weights, `*` and region-prefix matching.
- Calling `setLanguageNeutralReads` again replaces the whole list, which is how tests install fixtures.
