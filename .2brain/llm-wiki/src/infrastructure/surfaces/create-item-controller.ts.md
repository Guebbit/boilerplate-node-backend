---
source: src/infrastructure/surfaces/create-item-controller.ts
source_sha256: 6f86103e0915d036ba903c525f21794d9127db53385c3dbaa9b35c959e3b7883
context_sha256: 54737d99edf28414b9134f55ad688b1075f7ce5502669bb6f8e9008c9d5834ee
generated_at: 2026-12-14T10:57:48.374574+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-item-controller.ts

## Purpose
Provides a shared factory for the "read-one" Express controller: fetch an entity by path id, answer 404 with the module's own i18n key when nothing is found or when the id is malformed, and route any other failure through the shared database-error handling. It exists so that "a malformed id answers as an unknown one" is decided once for the API's contract rather than inline in each module.

## Key elements
- `ItemControllerSpec` — the per-entity configuration:
  - `entity`: lower-case singular name (e.g. `'note'`), used to build the operation name.
  - `fetch(id, request)`: returns a `Promise<unknown>`. It receives the request because visibility depends on the caller (e.g. `callerScope` or `requirePermission`). A miss is `null`/`undefined`/`void`; any other value is serialized as-is.
  - `notFoundKey`: i18n key for the 404 message.
- `createItemController(spec)` — returns an Express handler named via `namedHandler`, with the operation name `get<Entity>Item` (e.g. `getNoteItem`) built by `operationName('get', entity, 'Item')`. The handler:
  1. Calls `requireId` with `{ notFound: notFoundKey }`. If the id is invalid, it returns without calling `fetch`.
  2. Calls `fetch(id, request)`.
  3. On a falsy result, sends `rejectResponse(response, 404, [t(notFoundKey)])`.
  4. Otherwise calls `setEtag(response, item)` and then `successResponse(response, item)`.
  5. Errors are handled with `.catch(catchAs(response, operation))`.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `operationName`, `namedHandler` and `catchAs`, which give the handler its name and its error handling.
- `src/infrastructure/http/ids.ts` supplies `requireId`, which validates the path id before the fetch runs.
- `src/infrastructure/http/response.ts` supplies `rejectResponse` and `successResponse` for the 404 and success responses.
- `src/infrastructure/http/preconditions.ts` supplies `setEtag`, which sets the version that edit forms send back as `If-Match`.
- `src/infrastructure/i18n/index.ts` supplies `t`, which translates `notFoundKey`. `src/infrastructure/i18n/context.ts` is a neighbor, but the file does not import it directly.
- `src/modules/notes/controllers/get-note.ts`, `src/modules/users/controllers/get-user.ts` and `src/modules/webhooks/controllers/get-subscription.ts` are the consumers that build their read-one controllers from this factory.
- `tests/unit/infrastructure/surfaces/create-item-controller.test.ts` covers it.

## Notes
- The `fetch` function should signal a miss by returning a falsy value, not by throwing. Thrown errors go to `catchAs`, which the module comment describes as the `rejectDatabaseError` path.
- The row is never inspected beyond a truthiness check, so a falsy but valid value would be treated as a 404.
- The operation name feeds the log line, stack traces and the generated tables in `docs/modules/`, so the `entity` string should stay consistent with those.
