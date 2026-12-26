---
source: src/modules/locales/controllers/get-locale-messages.ts
source_sha256: a0b7df95a81f0bd5804b77ce5e548ecd99049c8c404a69a9e415c9b53bc5376e
context_sha256: 94a61918c76126eb68b19475134fd85d604b226e9ed18e34134652db91d49125
generated_at: 2026-12-25T00:21:20.359689+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/controllers/get-locale-messages.ts

## Purpose
Express controller for `GET /locales/:locale/messages`. It is a thin HTTP adapter over `localeService.readMessages`. It returns the client's dictionary for one language, nested to match `GET /locales/:locale`. The endpoint is public and cacheable.

## Key elements
- **`getLocaleMessages(request, response)`** is the only export.
  - It validates `request.query` with `GetLocaleMessagesQueryParams` through `parseBody`. If validation fails, it returns early, and the response has already been sent.
  - It calls `localeService.readMessages(locale, query.app, includeInactive)`.
  - If the service result is refused, it returns early.
  - Otherwise it sets `Content-Language` to `result.data.locale` and sends `successResponse<LocaleMessages>`.
  - Rejections go to `catchAs(response, 'getLocaleMessages')`.

## Relationships
- **`src/infrastructure/http/controller.ts`** provides `parseBody` (query validation), `refused` (checks whether the service result is an error and responds if so), and `catchAs` (the error handler).
- **`src/infrastructure/http/response.ts`** provides `successResponse`.
- **`src/modules/locales/services/index.ts`** provides `localeService`. This controller uses its `readMessages` method and its `callerScope`.
- **`src/kernel/access/query.ts`** provides `hasAnonymousReadScope`. The controller uses it to decide whether the caller gets inactive languages too.
- **`src/types/index.ts`** provides the `LocaleMessages` type.
- **`src/modules/locales/routes.ts`** is the neighbor that wires this handler to the route.

## Notes
- **`?app=` handling.**
  - The query is parsed instead of read directly. `?app=a&app=b` arrives as an array and `?app=` as an empty string, and neither is a valid app.
  - A blank value is refused with a 422. It is not treated as "the default". To get the default frontend copy, the client omits the parameter.
- **Inactive languages.** The third argument to `readMessages` is `!hasAnonymousReadScope(localeService.callerScope, request.caller)`. A caller whose read scope differs from an anonymous caller's (`readAll:Locale`) also gets inactive languages, which serves as the draft preview.
- **Caching.** Admin writes clear `locale:<code>` and `locales:manifest`, so an edit shows up on the next request.
- **`Content-Language`.** The controller sets it itself, because the route is language-neutral and no middleware labels it.
