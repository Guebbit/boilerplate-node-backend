---
source: src/modules/locales/controllers/get-locale-entries.ts
source_sha256: 9093fb25c9a107ff7ce66ca06f2383a45bf392af7ca7379998b8b780c063ccc0
context_sha256: 52f9e34b159077fd4d38294b7526e09c2bc76ce61f60937dcffd9094b1588c7e
generated_at: 2026-12-29T06:29:08.108422+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/controllers/get-locale-entries.ts

## Purpose
Express controllers for the admin read endpoints of a locale's dictionary entries. It is a thin HTTP adapter over `localeService`. It validates query input, calls the service, and writes the response with an ETag.

## Key elements
- `relaxedQuery(generated)` is a private schema builder shared by both list routes. It swaps the generated `page` and `pageSize` for the shared infra schemas. It wraps `text` in `blankToUndefined`, so `?text=` means "no filter". It then makes every field optional with `.partial()`.
- `listLocaleEntriesQuerySchema` is the relaxed query for the all-apps list, built from `ListLocaleEntriesQueryParams`. The comment says a stale `?app=` is a 422 because the schema is strict.
- `listAppLocaleEntriesQuerySchema` is the relaxed query for the one-app list, built from `ListAppLocaleEntriesQueryParams`. The app comes from the path.
- `listEntries(request, response, schema, app?)` is the shared reader for both list routes:
  - It reads the query with `readInput` (`surface: 'list'`, numeric `page` and `pageSize`).
  - It validates the result with `parseBody`.
  - It calls `localeService.searchEntries(locale, filters)`, adding `app` to the filters when the path names one.
  - It handles a refused result with `refused`, sets the ETag from `result.data`, and responds with `successResponse<LocaleEntriesResponse>`.
  - Errors go to `catchAs(response, 'getLocaleEntries')`.
- `getLocaleEntries` handles `GET /locales/:locale/entries`. It returns flat, paginated rows across all apps.
- `getAppLocaleEntries` handles `GET /locales/:locale/apps/:app/entries`. It returns one app's slice, passing `request.params.app`.
- `getLocaleEntry` handles `GET /locales/:locale/apps/:app/entries/:entryId`:
  - It validates `entryId` with `requireId`. Failure answers `locales.error-entry-not-found`.
  - It calls `localeService.getEntry`.
  - It maps the result with `presentLocaleEntry`, sets the ETag, and responds with `successResponse<LocaleEntry>`.
  - Errors go to `catchAs(response, 'getLocaleEntry')`.

## Relationships
- `infrastructure/http/request.ts` provides `readInput`, which decodes the query params.
- `infrastructure/http/schemas.ts` provides `pageSchema`, `pageSizeSchema` and `blankToUndefined`.
- `infrastructure/http/controller.ts` provides `parseBody`, `refused` and `catchAs`.
- `infrastructure/http/response.ts` provides `successResponse`.
- `infrastructure/http/preconditions.ts` provides `setEtag`.
- `infrastructure/http/ids.ts` provides `requireId`.
- `../services` provides `localeService`, which supplies `searchEntries` and `getEntry`.
- `../presenters` provides `presentLocaleEntry`, used only for the single-entry route.
- `@api/schemas.zod` provides the generated query schemas that are extended here.
- `@types` provides the `LocaleEntriesResponse` and `LocaleEntry` wire types.
- `routes.ts` is the neighbor that wires these exported handlers to their paths.

## Notes
- The list routes are not cached on purpose. The comments say a translator is actively editing this data.
- The list response needs no presenter. `searchEntries` already returns the wire shape (`LocaleEntry`), so `result.data` is used directly.
- The ETag is derived from the language's `revision`. The comments say an import's `If-Match` compares against it, so either list's tag works.
- On `getLocaleEntry`, an entry in another app or language, an unknown id and a malformed id all return the same 404.
- Handlers return Promises, and `Promise.resolve()` is returned when validation has already written an error response.
