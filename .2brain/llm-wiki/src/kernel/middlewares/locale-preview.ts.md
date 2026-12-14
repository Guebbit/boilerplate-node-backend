---
source: src/kernel/middlewares/locale-preview.ts
generated_at: 2026-12-14T08:08:44.163074+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/locale-preview.ts

## Purpose
Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and the caller may read drafts, the request is re-bound to that language and the response is marked private and uncached. Everyone else keeps the live locale chosen earlier by `locale.ts`, with no error.

## Key elements
- `previewDraftLanguage(request, response, next)` — the only export. Steps:
  - Takes the first entry of `request.acceptsLanguages()` (ranges listed best first) and maps it through `draftLocaleFor`.
  - Calls `next()` unchanged if that isn't a draft language, if `request.locale` already equals it, or if `canPreviewDraftLanguages(request.caller)` is false.
  - Otherwise builds a context with `createPreviewContext(draft)` and sets `request.locale` and `request.t` from it.
  - Sets the `Content-Language` header to the draft and calls `markDraftPreview(response)`.
  - Continues the chain inside `runWithLocaleContext(context, next)`.

## Relationships
- `src/infrastructure/i18n/index.ts`: supplies `draftLocaleFor`, `createPreviewContext` and `runWithLocaleContext`. The neighbors `context.ts` and `served.ts` sit in the same i18n module, but this file doesn't import them directly.
- `src/kernel/translation.ts`: provides `canPreviewDraftLanguages`, the permission check (`display:Locale`, asked through the translation port).
- `src/infrastructure/http/middlewares/cache.ts`: provides `markDraftPreview`, which makes the response `private, no-store`. The header comment says `setCache` builds its key from `request.locale`, which is why this middleware must run first.
- `src/modules/notes/routes.ts`: a router that, as the graph neighbor, presumably mounts this middleware. The file itself doesn't show the mounting.
- `tests/unit/kernel/locale-preview.test.ts`: unit tests for this middleware.

## Notes
- Mounting order matters: after `getAuth` (needs `request.caller`) and before `setCache` (its key uses `request.locale`).
- Only the first language in the header counts. A draft at `q=0.5` behind a live language does not trigger a preview.
- Reads in preview mode resolve the draft language's text over the normal live chain, field by field.
