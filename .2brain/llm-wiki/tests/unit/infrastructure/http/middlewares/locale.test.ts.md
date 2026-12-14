---
source: tests/unit/infrastructure/http/middlewares/locale.test.ts
source_sha256: 66e1a52634aafd879677862a6f5b6262a1031bfa8aeeb8eabfa0878093f5af4b
context_sha256: d9009fe65ac3180c2c32c7892b0041d18951577b583f4af1a560a2a2e8172133
generated_at: 2026-12-14T09:05:25.125546+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/locale.test.ts

## Purpose
Unit tests for the `attachLocale` Express middleware (`src/infrastructure/http/middlewares/locale.ts`) and its language-neutral-read helpers. The file documents and pins the middleware's four jobs. It negotiates a locale from `Accept-Language` and puts it on the request. It runs `next` inside the locale context so ambient `t()` calls see the request's language. It sets `Content-Language` to the locale actually served. It appends `Vary: Accept-Language`.

## Key elements
- **`makeRequest(acceptLanguage?)`** builds a request from `Object.create(express.request)`, so `acceptsLanguages` is Express's real negotiator (`accepts`/`negotiator`) rather than a hand-rolled stub. It is wrapped with `asStub<Request>`.
- **`makeResponse()`** is a stub response with `jest.fn()` for `set` and `vary`.
- **`negotiate(header)`** runs `attachLocale` for one header and returns `request.locale`.
- **`getOf(path, method)`** builds an Italian request with `method` and `path` shadowed via `Object.defineProperties`. `path` is a getter on Express's request prototype, so it is shadowed rather than assigned.
- **`describe('attachLocale')`** covers:
  - `request.locale` and `request.t` are set.
  - `next` runs inside the locale context (`getCurrentLocale()` and `getLocaleContext()` are checked from within `next`).
  - No context is left after the chain returns.
  - `Content-Language` carries the served locale, not the requested one (e.g. `zz` falls back).
  - `response.vary` is called with `'Accept-Language'`. It is asserted as `vary` rather than `set` because `vary` appends and preserves CORS's `Vary: Origin`.
  - A malformed header does not throw.
  - `next` is called exactly once.
  - A table of tag resolutions: `it`, `IT`, `it-CH` → `it`, and `en-GB` → `en`.
  - The highest q-weight wins over header order.
  - `q=0` refuses an entry.
- **`describe('behaviour deltas from the hand-rolled parser')`** pins two deliberate differences from the old `negotiateLocale`:
  - An unparseable q-weight (`it;q=banana`) drops the tag, so the result is the fallback locale.
  - A bare `*` resolves to the fallback locale, because `attachLocale` orders the fallback first among the offered candidates.
- **`describe('attachLocale against the served languages')`** uses `setServedLanguages(enabled, disabled)` and resets it in `afterEach`. It covers:
  - A registered language with no deployed file is picked once switched on.
  - `Content-Language` carries that language.
  - Switched-off, unregistered and deployed-but-disabled languages fall back.
  - A regional tag (`es-MX`) matches `es`.
  - q-weights are respected among the enabled languages.
  - A switched-off first choice is skipped in favour of the next one.
  - Before any refresh, exactly the deployed files are served (`es` falls back, `it` is served).
- **`describe('a language-neutral read')`** seeds `setLanguageNeutralReads([...])` in `beforeAll` and clears it in `afterAll`. It tests `isLanguageNeutral` as follows:
  - Listed paths are recognised, including `/locales/{locale}` patterns and a trailing slash. `/config` is also recognised, and it is not in the seeded list.
  - `/notes`, `/notes/e1`, `/locales/it/entries` and `/locales/translations/product/p1` are not recognised.
  - Only reads count: a `PUT` to `/locales/it` is not neutral.
  - `HEAD` is treated like `GET`.
  - The visible content also imports `labelNeutralRefusal`, but its tests are not shown here.

## Relationships
- **`src/infrastructure/http/middlewares/locale.ts`** is the code under test. It supplies `attachLocale`, `isLanguageNeutral`, `labelNeutralRefusal` and `setLanguageNeutralReads`.
- **`src/infrastructure/i18n/index.ts`** is the i18n barrel the tests import from. It supplies `getCurrentLocale`, `getFallbackLocale`, `getLocaleContext`, `listServedLocales`, `setServedLanguages` and `resetServedLanguages`. These are used to observe the ambient context and to control which languages are served. `catalog.ts`, `context.ts` and `served.ts` sit behind that barrel, and this file does not import them directly. The context and served-language behaviour the tests exercise belongs to `context.ts` and `served.ts`.
- **`tests/support/stub.ts`** supplies `asStub`, imported as `@tests/stub`. It is used to type the partial request and response objects.

## Notes
- The "inside the locale context" test is the key regression guard. If `next()` is hoisted out of `runWithLocaleContext`, `request.t` stays correct but ambient `t()` silently falls back to English.
- Served-language state is global. The tests that change it must reset it (`resetServedLanguages()` in `afterEach`, or `setLanguageNeutralReads([])` in `afterAll`).
