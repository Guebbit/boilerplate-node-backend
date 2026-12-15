---
source: src/modules/locales/controllers/post-locale.ts
source_sha256: 84b98b86a7300836ba4207adb382b1c5ea7f30c1447fa54e6f46bb374c7eec27
context_sha256: 5e9bb3e37a382a138c7c3b0c3868a178f34c764c1800705fd24a370b994fdc76
generated_at: 2026-12-14T11:52:38.027770+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/controllers/post-locale.ts

## Purpose
Express controller for the admin-only `POST /locales` endpoint, which registers a new language in the dynamic tier. A newly registered language that is switched on can be served immediately: later requests are negotiated against the updated list, and translated text and search follow. The API's own messages fall back to the default language until a dictionary file is deployed for it. Editing and deletion live in `./update-locale.ts` and `./delete-locale.ts`.

## Key elements
- **`createLocale(request, response)`**: the only export. It handles `POST /locales`.
  - It validates the body with `CreateLocaleBody` (from `@api/schemas.zod`), extended so that:
    - `tag` goes through `wellFormedLocale(...)`.
    - `name` and `nativeName` are checked with `localeService.localeDisplayName`.
  - It calls `localeService.createLanguage(body, callerContextOf(request))`.
  - If the result is refused, it stops there. Otherwise it calls `localeService.describeStoredLanguage(...)` on `result.data`, using `localeService.standingOn(request.caller)`.
  - It sets `Location: /locales/<tag>` and calls `answerAsResource` so the response is treated as the new resource (RFC 9110 §8.8.3). This means the first edit needs no re-read.
  - It sends the language with `createdResponse<Language>(response, language, location)`.
  - Rejected promises go to `catchAs(response, 'createLocale')`.

## Relationships
- **`@infrastructure/http/controller`** supplies `parseBody` (validation), `refused` (short-circuits on a refused service result) and `catchAs` (error handling).
- **`@infrastructure/http/schemas`** supplies `wellFormedLocale`, which refines the `tag` field.
- **`@infrastructure/http/request`** supplies `callerContextOf`, which builds the caller context passed to the service.
- **`@infrastructure/http/response`** supplies `createdResponse`, which builds the 201 response.
- **`@infrastructure/http/preconditions`** supplies `answerAsResource`, which attaches resource and location semantics for later conditional requests.
- **`../services`** supplies `localeService`, which holds the language creation, display and validation logic.
- **`@types`** supplies the `CreateLocaleRequest` and `Language` types.
- **`src/modules/locales/routes.ts`** is the file that mounts this handler. Admin gating is not visible in this file.
- **`src/modules/locales/tests/unit/service.test.ts`** is a unit test for the locale service that this controller relies on.

## Notes
- If body validation fails, `parseBody` has already written the response, so the handler returns early with no value.
- The `tag` is taken from the stored language (`language.tag`) when building `Location`, not from the request body.
- The handler returns the promise chain, not an awaited value. Errors from `createLanguage` or `describeStoredLanguage` are caught by the final `.catch`.
