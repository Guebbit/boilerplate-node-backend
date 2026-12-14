---
source: src/infrastructure/surfaces/create-delete-controller.ts
source_sha256: 6ac6e43f50b12cde4709fdb9b145a4794b5e216fbd8ab95837e6fc1b8cee0ff7
context_sha256: e50c4c0c6349e0ec6440d119a40b26595e975e410459dce60a4bd43583036f0c
generated_at: 2026-12-14T08:05:46.987086+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-delete-controller.ts

## Purpose
Provides `createDeleteController`, a factory for the shared soft/hard delete handler used by every module that exposes a `DELETE /x/:id` and `DELETE /x/:id/hard` pair. Each module keeps its own `delete-<entity>.ts` controller file that makes one call to this factory, supplying only what differs per entity.

## Key elements
- **`DeleteControllerSpec`**: the per-entity config:
  - `entity`: lower-case singular name (e.g. `'note'`). It is used to build the operation name (`deleteNote`).
  - `remove(id, hardDelete, request)`: the service call. It returns a `ServiceResult`. `hardDelete` true destroys the row, and false stamps `deletedAt`. It receives the raw `request` so the module can build its `CallerContext`. The service records its own audit row.
  - `notFoundKey`: the i18n key answered when the id matches nothing or is not a valid id.
- **`createDeleteController(spec)`**: returns an Express handler named for the entity through `namedHandler(operationName('delete', entity), ...)`. The name shows up in stack traces, logs and the generated `docs/modules/` tables.

Handler flow:
1. `requireId` reads the id from the **path only** and answers the not-found key if it is malformed.
2. `readInput` with `surface: 'delete'` and `anyTrue: ['hardDelete']` merges the flag from the path segment and the query.
3. `parseBody(hardDeleteSchema, ...)` validates the flag. On failure it sends a 422 and the handler stops.
4. `withIfMatch(request, id, () => remove(...))` runs the delete, fenced by an `If-Match` header if one is present.
5. `refused(response, result)` sends the error envelope if the service refused. Otherwise `noContentResponse` sends the success response.
6. `catchAs(response, operation)` handles thrown errors.

## Relationships
All neighbors are in `src/infrastructure/http/`:
- `controller.ts`: supplies `namedHandler`, `operationName`, `parseBody`, `refused`, `catchAs` and the `ServiceResult` type.
- `ids.ts`: `requireId` for path id validation and the not-found response.
- `request.ts`: `readInput` merges the `hardDelete` flag across transports.
- `schemas.ts`: `hardDeleteSchema` validates the flag.
- `preconditions.ts`: `withIfMatch` applies the optional `If-Match` precondition.
- `response.ts`: `noContentResponse` sends the success response.

## Notes
- `hardDelete` is OR'd across sources instead of following surface precedence. Any true value wins, all false or absent values default to false, and any undecodable value gives a 422. This stops a default `false` from outvoting a deliberate `true` sent on another transport.
- The id is never read from a body (RFC 9110 §9.3.5).
- A malformed id returns the same 404 as an unknown id.
- A valid `hardDelete` of `false` is distinguished from `undefined`, which means validation failed.
- The handler returns `Promise.resolve()` on early exits, so every path returns a promise.
- This is the delete counterpart of `createUpdateController`, whose `update` call works the same way.
