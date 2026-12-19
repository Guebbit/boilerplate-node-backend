---
source: src/kernel/middlewares/locale-preview.ts
source_sha256: 63bbecc6b3d129c3ea47f0a2af46a0ffda93dfebf832498df8b6650661814ec5
context_sha256: f5f795b49f65f3bdce8c8a7646af1547f84c17d38c3d7986c94d736f95bef204
generated_at: 2026-12-19T04:40:23.032266+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/locale-preview.ts

## Purpose
Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language and the response is marked uncacheable. Everyone else keeps the live locale already chosen by `locale.ts`, and is never given an error.

## Key elements
- `previewDraftLanguage(request, response, next)`: the only export.
  - Takes the first entry of `request.acceptsLanguages()`. Express returns these best-first, so a draft at a lower `q` behind a live language does not trigger a preview.
  - Calls `next()` unchanged if the first language isn't a draft (`draftLocaleFor`), already equals `request.locale`, or the caller fails `canPreviewDraftLanguages(request.caller)`.
  - Otherwise it builds a context with `createPreviewContext(draft)` and sets `request.locale` and `request.t` from it. It sets the `Content-Language` header to the draft and calls `markDraftPreview(response)`. Then it calls `next` inside `runWithLocaleContext(context, next)`.

## Relationships
- `src/infrastructure/i18n/index.ts`: supplies `draftLocaleFor`, `createPreviewContext` and `runWithLocaleContext`.
- `src/infrastructure/i18n/context.ts` and `served.ts`: sit in the same i18n area. The file doesn't import them directly, so their exact roles are not visible here.
- `src/kernel/translation.ts`: provides `canPreviewDraftLanguages`, the `display:Locale` check made through the translation port.
- `src/infrastructure/http/middlewares/cache.ts`: provides `markDraftPreview`, which makes the response `private, no-store`. `setCache` builds its key from the request's locale, so this middleware must run before it.
- `src/modules/notes/routes.ts`: related through the graph. The header says the middleware is mounted per router, so this is probably one such mount point.
- `tests/unit/kernel/locale-preview.test.ts`: unit tests for this middleware.

## Notes
- Mount order matters. It must come after `getAuth`, which sets `request.caller`, and before `setCache`.
- Reads under the preview resolve the draft language's text over the normal live chain, field by field.
