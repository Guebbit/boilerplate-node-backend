---
source: tests/unit/kernel/locale-preview.test.ts
source_sha256: dd124321456525a5f54408be8eeb68fed7c822f824c4ea116795f0eb58749e37
context_sha256: 30b9c8697e5e8aeb117eeab3f81d63453a2046965e1171a926c7bb179d1edaaa
generated_at: 2026-12-14T09:16:24.080112+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/locale-preview.test.ts

## Purpose
Unit tests for the `previewDraftLanguage` middleware (`src/kernel/middlewares/locale-preview.ts`). The middleware re-binds a request to a draft (switched-off) language only when the caller's first `Accept-Language` choice is a draft language and the translation port says the caller may read drafts. Every other path must leave the live locale chosen by `attachLocale` untouched.

## Key elements
- `STAFF` — a stub `Caller` (`{ id: 'staff' }`) that the port double recognizes.
- `portAllowing(allowed)` — builds a stub `TranslationPort` whose `canPreviewDrafts(caller)` returns true only if `allowed` and the caller is `STAFF`.
- `run(ranges, caller = STAFF)` — helper that builds stub `Request`/`Response` objects (request starts with `locale: 'en'`; `acceptsLanguages()` returns `ranges`), calls the middleware, and returns `request`, `response`, the captured lowercased response headers, and `inside()`. `inside()` gives the `getLocaleContext()` value seen from within `next`.
- `beforeEach` / `afterEach` — set served languages to live `['fr']` and draft `['de']`, and register an allowing port. Afterwards they unregister the port and call `resetServedLanguages()`.
- Test cases:
  - **Re-bind:** `['de', 'en']` with an allowed caller sets `request.locale` to `de`, sets `Content-Language: de` and `Cache-Control: private, no-store`, marks `isDraftPreview(response)`, and makes the locale context inside `next` `{ locale: 'de', preview: true }`.
  - **`it.each` no-op cases:** a draft behind a live language (`['fr','de']`), a wildcard, an empty list, a live language only, and a regional tag of the draft (`de-AT`). Each leaves the locale as `en`, sets no `Content-Language`, and is not a draft preview.
  - **No re-bind:** an anonymous caller, a caller the port denies, and no registered port (locales uninstalled).

## Relationships
- `@kernel/middlewares/locale-preview` — the unit under test.
- `@kernel/translation` — supplies `registerTranslationPort` and the `TranslationPort` type. The tests register doubles, and `undefined` simulates the port being absent.
- `@infrastructure/i18n` (`index`, `context`, `served`) — `setServedLanguages` / `resetServedLanguages` configure which languages are live or draft. `getLocaleContext` is read from inside `next` to check the bound context.
- `@infrastructure/http/middlewares/cache` — `isDraftPreview(response)` is used to check that the response was flagged as a draft preview.
- `@types` (`auth-context`, `index`) — provides the `Caller` type.
- `@tests/stub` — `asStub` builds the partial `Request`, `Response`, `Caller` and port doubles.

## Notes
- The request locale starts as `'en'`, which stands in for the live pick `attachLocale` already made. Tests assert that value is preserved when the middleware does nothing.
- Regional tags such as `de-AT` are deliberately not treated as a match for the draft language `de`.
- The `response.vary` stub is a `jest.fn()`, but no test asserts on it.
