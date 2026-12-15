---
source: src/infrastructure/http/middlewares/locale.ts
source_sha256: 84a92b7ecc72b19028bde4ea45da6a5f10b13f67962d5022ae381727299489b4
context_sha256: 007af83e0f889a29b730470c5438a6f79cd08c426ec51dd33a33b7efb6331539
generated_at: 2026-12-14T10:42:38.657006+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/locale.ts

## Purpose
Express middleware that negotiates the request's language once, before routing. It exposes the result explicitly (`request.locale`, `request.t`) and ambiently through AsyncLocalStorage, so services, repositories and Zod thunks that import `t` from `@infrastructure/i18n` get the same binding. It also sets `Content-Language` and `Vary: Accept-Language` on responses, except for language-neutral reads (see Notes).

## Key elements
- `attachLocale(request, response, next)`: the middleware. It builds a locale context from the negotiated locale and sets `request.locale` and `request.t`. It labels the response, or records it as unlabelled if the route is language-neutral. It then calls `runWithLocaleContext(context, next)`.
- `negotiateLocale` (private): calls `request.acceptsLanguages(...listServedLocales())` and falls back to `getFallbackLocale()` when nothing matches. The fallback is listed first, so a bare `*` or a missing header resolves to it.
- `setLanguageNeutralReads(declared)`: replaces the list of language-neutral path matchers with `/config` plus the declared OpenAPI-style templates. `{name}` becomes one path segment, `[^/]+`. It is called once at module load with `[]`, so `/config` is recognised before any module declares.
- `isLanguageNeutral(request)`: true for GET or HEAD on a listed path. A trailing slash is ignored.
- `labelNeutralRefusal(response)`: labels a refusal on a language-neutral read with the stored locale. It does nothing for any other response.
- `labelWithLocale` and `unlabelledLocales` (private): `labelWithLocale` sets `Content-Language` and `Vary: Accept-Language`. `unlabelledLocales` is a `WeakMap<Response, string>` of locales for responses left unlabelled.

## Relationships
- `src/infrastructure/i18n/index.ts` supplies `createLocaleContext`, `getFallbackLocale`, `listServedLocales` and `runWithLocaleContext`. The related i18n files (`catalog.ts`, `context.ts`, `served.ts`) sit behind it.
- `src/infrastructure/http/response.ts`: `rejectResponse` calls `labelNeutralRefusal`. The comments also cite `doNotRetryResponses` in this file as the precedent for using a WeakMap.
- `src/modules/locales/module.ts`: its `onRegistered` calls `setLanguageNeutralReads` with the enabled modules' `languageNeutralReads`.
- `src/app.ts`: mounts `attachLocale` before the routes.
- `tests/unit/infrastructure/http/middlewares/locale.test.ts`: covers this file. The file's own comments say tests call `setLanguageNeutralReads` to install a fixture.

## Notes
- Language-neutral reads get neither header up front, because their success body has no words in it. A refusal on such a read is translated, so `rejectResponse` adds both headers through `labelNeutralRefusal`.
- The neutral list lives here rather than as a route flag because the middleware runs before routing. Limiter and parser refusals therefore already speak the caller's language, and the matching route is not yet known. A global header cannot be patched after the fact.
- A `WeakMap` is used instead of `response.locals` because `rejectResponse` is called with hand-built response stubs that have no `locals`.
- Only served locales can be picked: those switched on (deployed or registered) plus the fallback. A switched-off or unknown tag falls back like a missing header.
- Matching of q-weights, `*` and region prefixes (`en-GB` to `en`) is left to Express's `acceptsLanguages`, not reimplemented by hand.
- `setLanguageNeutralReads` replaces the whole list rather than appending to it.
