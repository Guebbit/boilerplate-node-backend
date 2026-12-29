---
source: src/modules/locales/controllers/post-locale-entry.ts
source_sha256: a0f26ef60d0ad96971b256d42befd9f6b6954a947b15f2eb13c8f9ac67d1fa25
context_sha256: c9baf4b097942dd351796d04af077a8f9f6f86ecc74f0e3a433ab6545077d7a0
generated_at: 2026-12-29T06:29:15.621790+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/controllers/post-locale-entry.ts

## Purpose
Express controller for `POST /locales/:locale/apps/:app/entries` (admin). It adds a single key to an app's locale dictionary, delegating to the locale service and replying with `201 Created` plus a `Location` header.

## Key elements
- `createTrimmedEntryBody` (module-private): the generated `CreateLocaleEntryBody` zod schema, extended so `key` is wrapped with `trimmedInto`. The key is trimmed before validation, so a blank key produces a field-level 422.
- `createLocaleEntry` (exported): the request handler. Its flow:
  1. `parseBody` validates `request.body` against the trimmed schema. If validation fails it returns early, since `parseBody` handles the response.
  2. It calls `localeService.createEntry(locale, app, body, callerContextOf(request))`.
  3. If `refused(response, result)` is true, it returns early.
  4. Otherwise it builds the entry with `presentLocaleEntry(result.data)` and sets `location` to `/locales/{entry.locale}/apps/{app}/entries/{entry.id}`.
  5. It calls `answerAsResource(response, entry, location)`, then `createdResponse<LocaleEntry>(response, entry, location)`.
  6. A trailing `.catch(catchAs(response, 'createLocaleEntry'))` maps unexpected errors to a response.

## Relationships
- `@infrastructure/http/controller`: supplies `parseBody`, `refused` and `catchAs`, which handle validation failures, service refusals and error mapping.
- `@infrastructure/http/request`: `callerContextOf` extracts the caller context passed to the service.
- `@infrastructure/http/response`: `createdResponse` sends the created-resource reply.
- `@infrastructure/http/preconditions`: `answerAsResource` is called with the entry and its location before `createdResponse`.
- `@infrastructure/http/schemas`: `trimmedInto` provides the key-trimming schema wrapper.
- `../services` (`index.ts`): `localeService.createEntry` holds the business logic.
- `../presenters`: `presentLocaleEntry` converts the service result into the API `LocaleEntry` shape.
- `@types` (`src/types/index.ts`): provides the `CreateLocaleEntryRequest` and `LocaleEntry` types.
- `routes.ts` is not imported here. Per the module doc, the route wiring for the path lives there.

## Notes
- The body schema comes from `@api/schemas.zod`, not from a local definition. This file only overrides `key`.
- The `Location` URL uses `request.params.app` and the presented `entry.locale`, not the `:locale` param.
- `answerAsResource` and `createdResponse` are both called with the same entry and location. This file doesn't show how they divide the work.
