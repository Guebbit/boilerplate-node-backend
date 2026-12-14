---
source: src/infrastructure/surfaces/create-item-controller.ts
source_sha256: 6f86103e0915d036ba903c525f21794d9127db53385c3dbaa9b35c959e3b7883
context_sha256: 57de3400a864336918625b919115c63a2da741533c4ac9fe3544c9b07728a9ec
generated_at: 2026-12-14T08:06:00.048894+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-item-controller.ts

## Purpose
Provides a shared factory for "read-one" Express controllers. It fetches an entity by path id, answers 404 with a module-specific i18n key when nothing is found or the id is malformed, and serializes the row with an ETag otherwise. It exists so the decision that "a malformed id answers as an unknown one" has a single place in the codebase.

## Key elements
- `ItemControllerSpec`: the per-entity configuration.
  - `entity`: lower-case singular name, e.g. `'note'`. It is used to name the operation.
  - `fetch(id, request)`: returns `Promise<unknown>`. It receives the request so the module can apply caller-based visibility (e.g. `callerScope` or `requirePermission`). A falsy result (`null`/`undefined`/`void`) means a miss.
  - `notFoundKey`: the i18n key for the 404 message.
- `createItemController(spec)`: builds the handler. The operation name comes from `operationName('get', entity, 'Item')`, e.g. `getNoteItem`, and is applied with `namedHandler`. The handler:
  1. Calls `requireId` with `{ notFound: notFoundKey }`. If the id is invalid, it stops before the database is queried.
  2. Calls `fetch(id, request)`.
  3. On a falsy result, calls `rejectResponse(response, 404, [t(notFoundKey)])`.
  4. Otherwise calls `setEtag(response, item)` and then `successResponse(response, item)`.
  5. Passes any rejection to `catchAs(response, operation)`.

## Relationships
- `src/infrastructure/http/controller.ts`: provides `operationName`, `namedHandler` and `catchAs`. These give the handler its name for logs, stack traces and `docs/modules/`, and handle errors.
- `src/infrastructure/http/ids.ts`: `requireId` validates the path id and writes the not-found response itself.
- `src/infrastructure/http/preconditions.ts`: `setEtag` sets the version that an edit form sends back as `If-Match`.
- `src/infrastructure/http/response.ts`: `rejectResponse` and `successResponse` write the 404 and the success response.
- `src/infrastructure/i18n/index.ts`: `t` translates `notFoundKey`.
- `src/infrastructure/i18n/context.ts`: listed as a graph neighbor, but the file does not import it directly.
- `src/modules/notes/controllers/get-note.ts`: a module-level consumer, with `note` as the example entity.
- `tests/unit/infrastructure/surfaces/create-item-controller.test.ts`: unit tests for this factory.

## Notes
- The row is treated as opaque (`unknown`). The controller never inspects it beyond a truthiness check, so a falsy value such as `0` or `''` would also be treated as a miss.
- `fetch` is expected to signal a miss by returning a falsy value, not by throwing. Anything it throws is handled by `catchAs`, not turned into a 404.
- The handler returns `Promise.resolve()` early when `requireId` fails, because `requireId` has already sent the response.
