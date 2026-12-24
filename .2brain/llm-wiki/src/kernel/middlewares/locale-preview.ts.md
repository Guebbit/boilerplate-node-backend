---
source: src/kernel/middlewares/locale-preview.ts
source_sha256: 0475f14ef329abc1455cdfca90fdbb6e9ef626acfab5f1cf4d43c9e1428ec84e
context_sha256: f5f795b49f65f3bdce8c8a7646af1547f84c17d38c3d7986c94d736f95bef204
generated_at: 2026-12-24T23:32:59.716120+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/locale-preview.ts

## Purpose
Express middleware that lets staff preview a draft (switched-off) language's translated text. If the caller's first `Accept-Language` choice is a draft language and they may read drafts, the request is re-bound to that language. Everyone else keeps the live locale already chosen by `locale.ts`, with no error.

## Key elements
- `previewDraftLanguage(request, response, next)`: the only export. It does the following:
  - It takes the first entry of `request.acceptsLanguages()`, which Express lists best first. A draft behind a live language at a lower `q` is therefore not treated as a request for the draft.
  - It resolves that entry with `draftLocaleFor`.
  - It calls `next()` unchanged if there is no draft, if `request.locale` already equals it, or if `canPreviewDraftLanguages(request.caller)` is false.
  - Otherwise it builds a context with `createPreviewContext(draft)`. It sets `request.locale` and `request.t` from that context, sets the `Content-Language` header to the draft, and calls `markDraftPreview(response)`.
  - It then continues the chain inside `runWithLocaleContext(context, next)`.

## Relationships
- `src/kernel/translation.ts`: provides `canPreviewDraftLanguages`, the permission check. Per the header comment, it asks the translation port whether the caller has `readAll:Locale`.
- `src/infrastructure/i18n/index.ts`: provides `draftLocaleFor`, `createPreviewContext` and `runWithLocaleContext`. The context module and `served.ts` are neighbors in the same i18n area, but this file does not import them directly.
- `src/infrastructure/http/middlewares/cache.ts`: provides `markDraftPreview`, which makes the response `private, no-store`.
- `src/modules/notes/routes.ts`: a router that mounts this middleware. The ordering rule below applies to it.
- `tests/unit/kernel/locale-preview.test.ts`: unit tests for this middleware.

## Notes
- Mount order matters. It must come after `getAuth`, because it reads `request.caller`, and before `setCache`, because the cache key is built from `request.locale`.
- Reads in a preview resolve the draft language's text over the normal live chain, field by field.
- Non-staff callers asking for a draft language are never rejected. They silently get the live locale.
