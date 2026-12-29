---
source: src/modules/locales/controllers/put-locale-entry.ts
source_sha256: 3a49c912494d7c45b80f62399c12bda19d41fa16c7501d16259a5dd1b7f02cb0
context_sha256: c516f9ed18f4ce897376433fbc326fcb0e934fca5444f053b0ad74f6cbe9cb7c
generated_at: 2026-12-29T06:29:21.907462+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/controllers/put-locale-entry.ts

## Purpose
Express controller for `PUT /locales/:locale/apps/:app/entries/:entryId` (admin). It edits the value of a single locale entry. The app is a path segment, so a PUT replaces exactly what the GET on the same URI lists.

## Key elements
- `replaceLocaleEntry(request, response)` is the only export. It is an Express handler with these steps:
  1. Validates `entryId` with `requireId`. A bad id gets a not-found response using the message key `locales.error-entry-not-found`.
  2. Validates `request.body` against the `ReplaceLocaleEntryBody` zod schema with `parseBody`.
  3. Calls `localeService.updateEntry(locale, app, entryId, body, callerContext)` inside `withIfMatch`.
  4. If `refused(response, result)` is true, the handler stops. Otherwise it sends `successResponse<LocaleEntry>` with `presentLocaleEntry(result.data)`.
  5. Rejections go to `catchAs(response, 'replaceLocaleEntry')`.

## Relationships
- `@infrastructure/http/controller` supplies `parseBody`, `refused` and `catchAs`.
- `@infrastructure/http/ids` supplies `requireId`.
- `@infrastructure/http/preconditions` supplies `withIfMatch`, which wraps the service call for optional `If-Match` handling.
- `@infrastructure/http/request` supplies `callerContextOf`, which builds the caller context passed to the service.
- `@infrastructure/http/response` supplies `successResponse`.
- `../services` supplies `localeService.updateEntry`, which does the actual update.
- `../presenters` supplies `presentLocaleEntry`, which shapes the result for the response.
- `@types` supplies the `LocaleEntry` and `ReplaceLocaleEntryRequest` types.
- `@api/schemas.zod` supplies the `ReplaceLocaleEntryBody` schema.
- `routes.ts` is the neighbor that wires this handler to the route.

## Notes
- The entry key cannot be edited. It is the identity clients look strings up by, so changing it means a delete plus an add.
- `If-Match` is optional. It names the entry's version, and the repository checks it, not this controller.
- The handler returns early without a value after `requireId` or `parseBody` fails, because those helpers have already written the error response.
