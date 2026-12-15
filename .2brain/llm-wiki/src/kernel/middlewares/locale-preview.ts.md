---
source: src/kernel/middlewares/locale-preview.ts
source_sha256: 63bbecc6b3d129c3ea47f0a2af46a0ffda93dfebf832498df8b6650661814ec5
context_sha256: f5f795b49f65f3bdce8c8a7646af1547f84c17d38c3d7986c94d736f95bef204
generated_at: 2026-12-14T11:04:04.452254+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/locale-preview.ts

## Purpose
Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language. All other callers keep the live locale that `locale.ts` already chose, with no error.

## Key elements
- `previewDraftLanguage(request, response, next)`: the only export. It does the following:
  - It takes the first entry of `request.acceptsLanguages()`, which Express lists best first, and passes it to `draftLocaleFor`. A draft at a lower `q` behind a live language is therefore ignored.
  - It calls `next()` unchanged if the result is not a draft, if `request.locale` already equals it, or if `canPreviewDraftLanguages(request.caller)` is false.
  - Otherwise it builds a context with `createPreviewContext(draft)` and sets `request.locale` and `request.t` from it. It then sets the `Content-Language` response header to the draft and calls `markDraftPreview(response)`. Finally it calls `next` inside `runWithLocaleContext(context, next)`.

## Relationships
- `@infrastructure/i18n` (`index.ts`): provides `draftLocaleFor`, `createPreviewContext` and `runWithLocaleContext`. The neighbors `context.ts` and `served.ts` sit in the same i18n area, but this file does not import them directly.
- `src/kernel/translation.ts`: provides `canPreviewDraftLanguages`, the permission check against the translation port (`display:Locale`).
- `src/infrastructure/http/middlewares/cache.ts`: provides `markDraftPreview`, which makes the response `private, no-store`.
- `src/modules/notes/routes.ts`: a router that mounts this middleware.
- `tests/unit/kernel/locale-preview.test.ts`: unit tests for this middleware.

## Notes
- Order matters. Mount it per router after `getAuth`, because it reads `request.caller`. Mount it before `setCache`, because the cache key is built from `request.locale`.
- Reads under the preview resolve the draft language's text over the normal live chain, field by field.
