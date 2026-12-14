---
source: src/infrastructure/surfaces/create-restore-controller.ts
source_sha256: eb2f84ac02dd493cb57a14c0f663cd3d83f2de0a10c783c0c5dbef25b7ad090c
context_sha256: e6b3573446ca8ba62acb11d821071dfbb9f03e45f77da5aaf4918ac04a6d5f75
generated_at: 2026-12-14T08:06:17.532939+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-restore-controller.ts

## Purpose
Provides a factory for the `POST /x/:id/restore` endpoint shared by every module whose `DELETE /x/:id` soft-deletes. Restore is a separate verb because DELETE must be safe to repeat (RFC 9110 §9.2.2), so a retried DELETE can never bring a record back.

## Key elements
- **`RestoreControllerSpec<TRow>`**: the per-entity configuration:
  - `entity`: lower-case singular name, used to name the operation and log line.
  - `restore(id, request)`: the service call. It returns a `ServiceResult<TRow>`: 404 when absent, 409 when not soft-deleted, otherwise the restored row. It receives the raw `request` so the module can build its `CallerContext`. The service records its own audit row.
  - `present(row, request)`: projects the row into the entity's contract shape, the same one its reads use. It may return a value or a promise.
  - `notFoundKey`: i18n key used when the id matches nothing or is not a valid id.
  - `basePath`: the collection path (e.g. `'/notes'`). `<basePath>/<id>` becomes the `Content-Location`.
- **`createRestoreController(spec)`**: returns an Express handler built with `namedHandler`, named like `restoreOrder`. The handler:
  1. Reads the id with `requireId`, which answers `notFoundKey` for a malformed id.
  2. Calls `restore`.
  3. Stops if `refused(...)` has already sent the error envelope.
  4. Otherwise runs `present`, calls `answerAsResource(response, shaped, `${basePath}/${id}`)`, then `successResponse(response, shaped, 200)`.
  5. Routes any rejection through `catchAs(response, operation)`.

## Relationships
- `http/controller`: supplies `namedHandler`, `operationName('restore', entity)`, `refused`, `catchAs` and the `ServiceResult` type.
- `http/ids`: `requireId` extracts and validates `:id`.
- `http/preconditions`: `answerAsResource` sets the restored row's tag and the `Content-Location` for the resource.
- `http/response`: `successResponse` sends the 200 body.

## Notes
- It mirrors `createUpdateController`'s approach of passing the raw `request` to the service, so audit and caller context are built in the module's own wiring, not here.
- `present` is wrapped in `Promise.resolve`, so it may be async.
- A malformed id is treated the same as an unknown one.
