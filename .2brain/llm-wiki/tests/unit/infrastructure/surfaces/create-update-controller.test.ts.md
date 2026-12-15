---
source: tests/unit/infrastructure/surfaces/create-update-controller.test.ts
source_sha256: ff76d2fbfc5fb427781943d4a60953f98908907ed347b9193e5621bb6af312d1
context_sha256: 2900c9a4fff4f41368eb58e9a538b2c83969507cb95e37add447c5347427d984
generated_at: 2026-12-14T13:59:18.046457+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/surfaces/create-update-controller.test.ts

## Purpose
Unit tests for `createUpdateController`, the shared PUT/PATCH controller factory. They pin the pipeline described in the module's docblock. PUT fills every omitted clearable field with `null` before calling the module's own `update()`. PATCH passes on only what the caller sent. The helpers `clearableFields` and `fillOmittedWithNull` are tested separately because every route's PUT depends on them, and a route-level test that never omits a field would miss a mutation in either.

## Key elements
- **`replaceSchema` / `patchSchema`**: a strict zod schema with a required `title`, a nullable optional `note` (clearable), and an optional `featured` boolean that can't be `null`. The PATCH schema is `replaceSchema.partial()`.
- **`makeController(overrides, idSource?)`**: builds a controller with `entity: 'widget'`, `versioned: true`, a succeeding `update` mock and an identity `present`. The id source defaults to `notFoundKey: 'widgets.not-found'`.
- **`makeRequest(body, id, multipart, ifMatch, method)`**: an Express `Request` stub. It sets `params.id`, answers `is('multipart/form-data')`, and returns the `If-Match` header from `get`.
- **`makeResponse()`**: a response stub extended with `setHeader` and `req.headers`, so the controller can set an `ETag`.
- **`savingUpdate(write)`**: an `update()` mock that calls `fencedSave` on a row loaded at `LOADED_REVISION` (4), as a real service would.
- **`describe('createUpdateController')`** covers:
  - PUT null-filling.
  - `completeReplace`: PUT calls it with the filled set and feeds its result to `update()`. PATCH never calls it.
  - `keptWhenOmitted`: an omitted field is left out of the change-set, but an explicit `null` is still passed.
  - PATCH sends only the fields the caller sent.
  - An explicit `null` passes straight through.
  - Multipart boolean decoding through `input.booleans`.
  - A malformed id gives 404, and the 404 comes before the body is read.
  - A schema violation gives 422.
  - A service refusal such as 409 is sent as returned.
  - Success responds through `present()` with status 200.
  - `idFrom` replaces the path id, for self-service resources like `/account`.
- **`describe('clearableFields')`**: asserts `clearableFields(replaceSchema)` equals `['note']`.
- **`describe('createUpdateController — conditional writes')`**: covers `If-Match` handling:
  - A stale `If-Match` gives 412 and no write.
  - A matching `"<revision>.x"` value writes and returns 200.
  - A stale `If-Match` on an unversioned resource (`versioned: false`) is ignored. The visible portion of that case ends mid-test.

## Relationships
- Imports `createUpdateController`, `clearableFields`, `createPatchController` and the types `UpdateControllerSpec` and `UpdateIdSource` from `src/infrastructure/surfaces/create-update-controller.ts`. That module is the unit under test.
- Uses `generateSuccess` and `generateReject` from `src/infrastructure/http/response.ts` to build the service results that `update()` mocks return.
- Uses `fencedSave` from `src/infrastructure/persistence/versioning.ts` in `savingUpdate`. That is how the `If-Match` / 412 cases run through the real versioning logic.
- Uses `makeResponseStub` from `tests/support/express.ts` and `asStub` from `tests/support/stub.ts`, both via the `@tests/*` aliases.

## Notes
- `VALID_ID` (`507f1f77bcf86cd799439011`) is a well-formed ObjectId, because `requireId` returns 404 for anything else.
- `update` is the controller's PATCH handler and `replace` is its PUT handler. The tests destructure them as `{ update: patch }` and `{ replace }`.
- The id check runs before body parsing. The test sends an invalid body with a bad id and expects 404, not 422.
