---
source: src/kernel/middlewares/locale-preview.ts
source_sha256: 0475f14ef329abc1455cdfca90fdbb6e9ef626acfab5f1cf4d43c9e1428ec84e
context_sha256: f5f795b49f65f3bdce8c8a7646af1547f84c17d38c3d7986c94d736f95bef204
generated_at: 2026-12-24T23:48:45.552709+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/locale-preview.ts

## Purpose
Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language. Everyone else keeps the live locale already chosen by `locale.ts`, with no error.

## Key elements
- `previewDraftLanguage(request, response, next)`: the only export.
  - It takes the first entry of `request.acceptsLanguages()`, which Express lists best first, and maps it through `draftLocaleFor`.
  - It calls `next()` unchanged if the result is not a draft, if `request.locale` already equals it, or if `canPreviewDraftLanguages(request.caller)` is false.
  - Otherwise it builds a context with `createPreviewContext(draft)` and sets `request.locale` and `request.t` from it.
  - It sets the `Content-Language` response header to the draft language.
  - It calls `markDraftPreview(response)`.
  - It runs `next` inside `runWithLocaleContext(context, next)`.

## Relationships
- `src/infrastructure/http/middlewares/cache.ts`: provides `markDraftPreview`, which makes the response `private, no-store`.
- `src/infrastructure/i18n/index.ts`: provides `draftLocaleFor`, `createPreviewContext` and `runWithLocaleContext`. `context.ts` and `served.ts` are sibling i18n modules in the same area, but this file does not import them directly.
- `src/kernel/translation.ts`: provides `canPreviewDraftLanguages`, the `readAll:Locale` permission check asked through the translation port.
- `src/modules/notes/routes.ts`: a router that mounts this middleware.
- `tests/unit/kernel/locale-preview.test.ts`: unit tests for this file.

## Notes
- Ordering matters: mount it per router after `getAuth`, because it needs `request.caller`. Mount it before `setCache`, because the cache key is built from `request.locale`.
- Only the first language choice counts. A draft listed behind a live language, for example at `q=0.5`, does not trigger a preview.
- Reads under a preview resolve the draft's text over the normal live chain, field by field.
