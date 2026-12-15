---
source: tests/unit/kernel/locale-preview.test.ts
source_sha256: dd124321456525a5f54408be8eeb68fed7c822f824c4ea116795f0eb58749e37
context_sha256: 30b9c8697e5e8aeb117eeab3f81d63453a2046965e1171a926c7bb179d1edaaa
generated_at: 2026-12-14T14:00:46.592651+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/locale-preview.test.ts

## Purpose
Unit tests for the `previewDraftLanguage` middleware in `src/kernel/middlewares/locale-preview.ts`. The middleware re-binds a request to a draft language only when the caller's first `Accept-Language` choice is a switched-off (draft) language and the translation port says the caller may read drafts. In every other case the live locale chosen by `attachLocale` must stay untouched.

## Key elements
- `STAFF`: a stub `Caller` (`{ id: 'staff' }`). The port double recognises it by identity.
- `portAllowing(allowed)`: builds a stub `TranslationPort` whose `canPreviewDrafts(caller)` returns `allowed && caller === STAFF`.
- `run(ranges, caller = STAFF)`: builds stub `Request` and `Response` objects and invokes the middleware. The request starts with `locale: 'en'`, and `acceptsLanguages()` returns `ranges`. The response records `set()` headers (lower-cased) and has a mocked `vary`. `next` captures `getLocaleContext()`. It returns `{ request, response, headers, inside }`, where `inside()` gives the locale context seen during `next`.
- `beforeEach`/`afterEach`: set the served languages to live `['fr']` and draft `['de']`, and register a permissive port. Afterwards they unregister the port and call `resetServedLanguages()`.
- Test cases:
  - **Draft first, allowed caller:** `request.locale` becomes `de`. `Content-Language` is `de`, and `Cache-Control` is `private, no-store`. `isDraftPreview(response)` is true, and the locale context inside `next` is `{ locale: 'de', preview: true }`.
  - **Parameterised "leaves alone" cases:** a draft behind a live language (`['fr','de']`), a wildcard, an empty list, a live language only, and a regional tag of the draft (`de-AT`). Each leaves the locale as `en`, sets no `Content-Language`, is not a draft preview, and has no `preview` flag in the context.
  - **No-preview cases:** an anonymous caller, a caller the port denies, and no registered port (locales uninstalled). Each leaves the locale as `en` and is not a draft preview.

## Relationships
- Tests `previewDraftLanguage` from `src/kernel/middlewares/locale-preview.ts`.
- Uses `registerTranslationPort` and the `TranslationPort` type from `src/kernel/translation.ts` to inject the double, or `undefined` to simulate no port.
- Uses `setServedLanguages`, `resetServedLanguages` and `getLocaleContext` from `src/infrastructure/i18n` (the index, which re-exports the served-languages and context modules) to define which languages are live or draft and to observe the bound locale context.
- Uses `isDraftPreview` from `src/infrastructure/http/middlewares/cache.ts` to check that the response was marked as a draft preview.
- Uses the `Caller` type from `@types` (`src/types`).
- Uses `asStub` from `tests/support/stub.ts` to build partial `Request`, `Response`, `Caller` and port doubles.

## Notes
- Only the first `Accept-Language` range is considered. A draft listed after a live language is ignored, and `de-AT` does not match the draft `de`.
- State is global (the translation port and served languages), so the setup and teardown hooks must reset it between tests.
