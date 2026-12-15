---
source: src/infrastructure/surfaces/create-delete-controller.ts
source_sha256: 6ac6e43f50b12cde4709fdb9b145a4794b5e216fbd8ab95837e6fc1b8cee0ff7
context_sha256: 48f9b1651e46b6ad2c3f0833f4c2440c5c30747c2ce878ff8d79f556e1e64365
generated_at: 2026-12-14T10:57:34.787686+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-delete-controller.ts

## Purpose
Provides `createDeleteController`, a factory for the soft/hard delete endpoints (`DELETE /x/:id` and `DELETE /x/:id/hard`) shared across modules. Each module keeps a small `delete-<entity>.ts` file that makes one call to this factory and supplies only what differs per entity: its name, its service call and its not-found key.

## Key elements
- **`DeleteControllerSpec`**: the per-entity spec.
  - `entity`: lower-case singular name, e.g. `'note'`. It is used to build the operation name, e.g. `deleteNote`.
  - `remove(id, hardDelete, request)`: the service call, returning `Promise<ServiceResult<unknown>>`. `hardDelete` true destroys the row. False stamps `deletedAt`. It receives the raw `request` so the module can build its own `CallerContext`. The service records its own audit row.
  - `notFoundKey`: the i18n key answered when the id matches nothing or is not a valid id.
- **`createDeleteController(spec)`**: returns an Express handler built with `namedHandler`. The handler is named for the entity (e.g. `deleteOrder`), which is the name that appears in stack traces and the generated `docs/modules/` tables.

Handler flow:
1. `requireId` reads the id from the path only (`surface: 'path'`). A malformed id gets the same 404 as an unknown one.
2. `readInput` with `surface: 'delete'` and `anyTrue: ['hardDelete']` merges `hardDelete` from the path segment (`routeFlag`) and the query.
3. `parseBody(hardDeleteSchema, ...)` validates the merged value. On failure it sends a 422 and the handler stops.
4. `withIfMatch(request, id, () => remove(...))` runs the delete. An `If-Match` header, if present, fences it.
5. `refused(response, result)` sends the error envelope if the service refused. Otherwise `noContentResponse` sends the success response.
6. `catchAs(response, operation)` handles thrown errors.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `namedHandler`, `operationName`, `parseBody`, `refused`, `catchAs` and the `ServiceResult` type.
- `src/infrastructure/http/ids.ts`: `requireId` validates the path id.
- `src/infrastructure/http/request.ts`: `readInput` merges the delete inputs.
- `src/infrastructure/http/schemas.ts`: `hardDeleteSchema` validates the flag.
- `src/infrastructure/http/preconditions.ts`: `withIfMatch` applies the optional `If-Match` fence.
- `src/infrastructure/http/response.ts`: `noContentResponse` sends the success response.
- `src/modules/users/controllers/delete-users.ts`: a module-level consumer of this factory.
- `src/modules/users/tests/integration/erasure-held-jobs.test.ts`: an integration test in the users module. The file content does not show how it relates to this factory.

## Notes
- `hardDelete` is OR'd across sources rather than following surface precedence. Any true wins, all false or absent defaults to false, and any undecodable value gives a 422. This stops the default `false` from outvoting a deliberate `true` sent on another transport.
- `parseBody` returns `undefined` on failure, so a valid `false` is distinguished from a failure by the `=== undefined` check.
- The id is never read from a body, per RFC 9110 §9.3.5.
- Success always returns no content. The service result's payload is ignored.
- `createUpdateController`'s `update` follows the same pattern of passing the raw `request` to the service.
