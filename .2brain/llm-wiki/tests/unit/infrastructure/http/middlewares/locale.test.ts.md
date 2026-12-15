---
source: tests/unit/infrastructure/http/middlewares/locale.test.ts
source_sha256: 66e1a52634aafd879677862a6f5b6262a1031bfa8aeeb8eabfa0878093f5af4b
context_sha256: d9009fe65ac3180c2c32c7892b0041d18951577b583f4af1a560a2a2e8172133
generated_at: 2026-12-14T13:48:05.796891+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/locale.test.ts

## Purpose
Unit tests for the `attachLocale` Express middleware and its language-neutral-read helpers (`src/infrastructure/http/middlewares/locale.ts`). The tests pin down the four things the middleware does. It negotiates a locale from `Accept-Language`. It runs `next` inside the locale context. It sets `Content-Language`. It appends `Vary: Accept-Language`.

## Key elements
- **`makeRequest(acceptLanguage?)`** builds a request from `Object.create(express.request)`, so `acceptsLanguages` is Express's real implementation (`accepts`/`negotiator`) and not a hand-rolled stand-in.
- **`makeResponse()`** is a stub response with `set` and `vary` as `jest.fn()` mocks.
- **`negotiate(header)`** runs `attachLocale` and returns `request.locale`.
- **`getOf(path, method)`** builds an Italian request, using `Object.defineProperties` to shadow `method` and `path`. `path` is a getter on Express's request prototype, so it has to be shadowed and can't be assigned.
- **`describe('attachLocale')`** covers:
  - `request.locale` and `request.t` are set.
  - `next` runs inside the locale context, checked with `getCurrentLocale()` and `getLocaleContext()`.
  - No context is left behind after the chain returns.
  - `Content-Language` carries the locale the client actually got, not the one it asked for.
  - `response.vary('Accept-Language')` is called.
  - A malformed header falls back instead of throwing.
  - `next` is called exactly once.
  - Table cases: `it`, `IT`, `it-CH` resolve to `it`, and `en-GB` resolves to `en`.
  - The highest q-weight beats header order.
  - `q=0` entries are ignored.
- **`describe('behaviour deltas from the hand-rolled parser')`** asserts two deliberate differences from the old parser:
  - A tag with an unparseable q-weight is dropped, so the request gets the fallback locale.
  - A bare `*` resolves to the fallback locale.
- **`describe('attachLocale against the served languages')`** drives negotiation with `setServedLanguages(enabled, disabled)` and resets it with `resetServedLanguages()` in `afterEach`. It covers:
  - Registered languages with no deployed file are picked once switched on.
  - `Content-Language` is labelled with the picked language.
  - Switched-off, deployed-but-off and unregistered languages fall back.
  - Regional tags such as `es-MX` match `es`.
  - q-weights are respected among the enabled languages.
  - A switched-off first choice is skipped in favour of the next one.
  - Before any refresh, exactly the deployed files are served.
- **`describe('a language-neutral read')`** uses `setLanguageNeutralReads([...])` in `beforeAll` and resets it to `[]` in `afterAll`. It tests `isLanguageNeutral`:
  - Declared paths are recognised, including a trailing slash and `{locale}` templated paths. `/config` is also recognised, although it is not in the declared list.
  - `/notes`, `/notes/e1`, `/locales/it/entries` and similar are not language-neutral.
  - Only reads count: a `PUT` to the same path is not neutral.
  - `HEAD` is treated like `GET`.
- The file imports `labelNeutralRefusal`. Its tests are in the part of the file not shown here.

## Relationships
- **`src/infrastructure/http/middlewares/locale.ts`** is the unit under test. It provides `attachLocale`, `isLanguageNeutral`, `labelNeutralRefusal` and `setLanguageNeutralReads`.
- **`src/infrastructure/i18n/index.ts`** is the public i18n entry point. The tests import `getCurrentLocale`, `getFallbackLocale`, `getLocaleContext`, `listServedLocales`, `setServedLanguages` and `resetServedLanguages` from it.
- **`catalog.ts`, `context.ts` and `served.ts`** (under `src/infrastructure/i18n/`) are not imported directly. They sit behind the `index.ts` exports above.
  - `context.ts` is presumably where the locale context that `getCurrentLocale` and `getLocaleContext` read is implemented.
  - `served.ts` is presumably where the served-language state behind `setServedLanguages` and `listServedLocales` lives.
  - `catalog.ts` is presumably the registered-language catalog.
- **`tests/support/stub.ts`** is imported as `@tests/stub` and provides `asStub<T>()`, which is used to type the request and response stubs.

## Notes
- Hoisting `next()` out of `runWithLocaleContext` would leave `request.t` correct while every ambient `t()` silently fell back to English. The "runs next inside the locale context" test exists to catch that.
- `Vary` is asserted through `response.vary` (an append), not `set`, so CORS's `Vary: Origin` survives.
- The served-language tests mutate global state. The `afterEach` and `afterAll` resets keep tests independent, so new tests that change served languages or neutral reads need the same cleanup.
