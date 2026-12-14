---
source: tests/unit/infrastructure/surfaces/create-update-controller.test.ts
source_sha256: ff76d2fbfc5fb427781943d4a60953f98908907ed347b9193e5621bb6af312d1
context_sha256: 2900c9a4fff4f41368eb58e9a538b2c83969507cb95e37add447c5347427d984
generated_at: 2026-12-14T09:15:20.340820+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/surfaces/create-update-controller.test.ts

## Purpose
Unit tests for `createUpdateController`, the shared PUT/PATCH controller factory. They verify the pipeline described in the module's docblock. PUT fills every omitted clearable field with `null` before calling the module's own `update()`. PATCH passes through only what the caller sent. `clearableFields` is also tested directly, because every route's PUT relies on it.

## Key elements
- **`makeController(overrides, idSource?)`**: builds a controller over a test `replaceSchema` and `patchSchema`. `update()` succeeds by default. The id source defaults to `{ notFoundKey: 'widgets.not-found' }` unless `idSource` is given.
- **`replaceSchema` / `patchSchema`**: a strict Zod object with a required `title`, a nullable optional `note` (the clearable field), and an optional `featured` boolean that cannot be `null`. `patchSchema` is its `.partial()`.
- **`makeRequest(body, id, multipart, ifMatch, method)`**: an Express `Request` stub with `params.id`, `is('multipart/form-data')` and `get('If-Match')`.
- **`makeResponse()`**: extends `makeResponseStub()` with `setHeader` and `req.headers`, so the controller can set an `ETag`.
- **`savingUpdate(write)`**: an `update()` that calls `fencedSave` on a row loaded at `LOADED_REVISION` (4), as a real service would.
- **`describe('createUpdateController')`** covers:
  - PUT fills omitted clearable fields with `null`, and passes an explicit `null` through unchanged.
  - `completeReplace` receives the filled change-set, and `update()` receives its result.
  - `keptWhenOmitted` leaves a field out of the change-set when it is omitted, but an explicit `null` still passes.
  - PATCH never runs `completeReplace` and does no filling.
  - Multipart booleans declared in `input.booleans` are decoded before validation.
  - Responses: 404 for a malformed id, and that check happens before the body is read. 422 for a schema violation. A service refusal such as 409 is sent through. Success goes through `present()` with status 200.
  - `idFrom` supplies the id when there is no path `:id`, as in a self-service `/account` route.
- **`describe('clearableFields')`**: for `replaceSchema` it returns exactly `['note']`.
- **`describe('createUpdateController — conditional writes')`**: covers `If-Match` handling. A stale value gives 412 and no write. A matching version writes and returns 200. On an unversioned resource (`versioned: false`), a stale `If-Match` is ignored. The file is cut off partway through this group, so further cases may exist.

## Relationships
- Tests `createUpdateController`, `createPatchController`, `clearableFields`, and the types `UpdateControllerSpec` and `UpdateIdSource`, all from `src/infrastructure/surfaces/create-update-controller.ts`.
- Uses `generateSuccess` and `generateReject` from `src/infrastructure/http/response.ts` to build the results `update()` returns.
- Uses `fencedSave` from `src/infrastructure/persistence/versioning.ts` in `savingUpdate`, so the 412 and `If-Match` cases run against the real versioning logic.
- Uses `asStub` from `tests/support/stub.ts` and `makeResponseStub` from `tests/support/express.ts` (imported via the `@tests/stub` and `@tests/express` aliases) to build typed request and response doubles.

## Notes
- `VALID_ID` is a well-formed ObjectId, because `requireId` returns 404 for anything else.
- The docblock says `clearableFields` and `fillOmittedWithNull` are pinned separately, so that a mutation in either is caught even by a route-level test that never omits a field. In the visible portion only `clearableFields` has its own test.
- `createPatchController` is imported but is not used in the visible portion of the file.
