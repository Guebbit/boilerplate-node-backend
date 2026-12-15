---
source: src/infrastructure/surfaces/create-restore-controller.ts
source_sha256: eb2f84ac02dd493cb57a14c0f663cd3d83f2de0a10c783c0c5dbef25b7ad090c
context_sha256: 0bae84667d8864ad6cf5fed8628ca4bd6f56f0b54be27ef85c877efb514bf9fb
generated_at: 2026-12-14T11:01:29.050503+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-restore-controller.ts

## Purpose
Provides a shared factory for the `POST /x/:id/restore` endpoint, which undoes a soft-delete. Restore is a separate verb because `DELETE` must be safe to repeat (RFC 9110 §9.2.2), so a retried `DELETE` can never bring a record back. Any module whose `DELETE /x/:id` soft-deletes can use it.

## Key elements
- **`RestoreControllerSpec<TRow>`**: the per-entity configuration:
  - `entity`: lower-case singular name (e.g. `'note'`), used to name the operation and log line.
  - `restore(id, request)`: the service call. It returns a `ServiceResult<TRow>`: 404 when absent, 409 when not soft-deleted, otherwise the restored row. It takes the raw `request` so the module can build its own `CallerContext`. The service records its own audit row.
  - `present(row, request)`: projects the row into the entity's contract shape, the same one its reads use. It may return a value or a promise.
  - `notFoundKey`: the i18n key answered when the id matches nothing or is not a valid id.
  - `basePath`: the collection path (e.g. `'/notes'`). `<basePath>/<id>` becomes the `Content-Location`.
- **`createRestoreController(spec)`**: returns an Express handler named `restore<Entity>` via `namedHandler`. The handler runs these steps:
  1. Read the id with `requireId`, and stop if it is invalid.
  2. Call `restore`.
  3. Stop if the service refused.
  4. Run `present`.
  5. Call `answerAsResource` with `${basePath}/${id}`.
  6. Send a `200` success response.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `operationName('restore', entity)`, `namedHandler`, `refused` (sends the 404/409 error envelope), `catchAs` (error handling for the promise chain) and the `ServiceResult` type.
- `src/infrastructure/http/ids.ts`: `requireId` reads `:id` from the route. A malformed id is answered with `notFoundKey`.
- `src/infrastructure/http/preconditions.ts`: `answerAsResource` sets the restored row's real tag and `Content-Location`.
- `src/infrastructure/http/response.ts`: `successResponse` sends the `200` body.
- `src/modules/users/controllers/post-user-restore.ts`: a module-level consumer of this factory.

## Notes
- The handler is promise-chained, not async/await. When `requireId` fails, it returns `Promise.resolve()` because the response has already been sent.
- `answerAsResource` is called on the shaped (presented) value, not the raw row, so the tag matches what the client receives.
- The doc comment points to `createUpdateController`'s `update` as the sibling pattern for passing `request` to the service.
