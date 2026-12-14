---
source: src/infrastructure/surfaces/create-update-controller.ts
source_sha256: 4b564cee2280acb812e13b3134325db5c8f23b965d0bb959f351bf8cac8680c2
context_sha256: 8d4040500c6280284dbbfc86dd3f1676d7cf28fe7487ff018d04d7efa1a13a83
generated_at: 2026-12-14T08:06:41.640648+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-update-controller.ts

## Purpose
Builds the shared update controllers for resources that accept both PUT (replace) and PATCH (merge). Both verbs run one pipeline (resolve id, decode, validate, update, respond). Only the front of it differs by verb. PUT fills omitted clearable fields with `null` and can null out stored map keys the body left out. PATCH validates against the patch schema and passes the body through.

## Key elements
- `createUpdateController(spec)`: returns `{ replace, update }`, two named express handlers. `replace` is PUT and `update` is PATCH.
- `createPatchController(spec)`: builds a PATCH-only handler, for resources whose body is only part of a bigger record. No PUT is offered.
- `clearableFields(schema)`: returns the names of fields whose schema accepts `null`. PUT uses these as the fields that omission clears.
- `UpdateIdSource`: the id comes from either a path param (`notFoundKey`, optional `idParam`) or a function (`idFrom`), never both.
- `PatchControllerSpec`: the per-entity spec.
  - `entity`
  - `versioned`
  - `patchSchema`
  - `input` (multipart string fields)
  - `update(id, changes, request)`: the module's merge, returning a `ServiceResult`.
  - `present(row, request)`: projects the saved row into its contract shape.
- `UpdateControllerSpec`: extends the patch spec with the following.
  - `replaceSchema`
  - `completeReplace`: nulls stored map keys the PUT body omitted.
  - `keptWhenOmitted`: fields excluded from the PUT fill, so omitting them keeps the stored value, for example an uploaded `imageUrl`. An explicit `null` still clears.
- `idOf` and `pipelineOf` (internal): `pipelineOf` is the shared pipeline.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `parseBody`, `refused`, `catchAs`, `namedHandler`, `operationName` and `ServiceResult`.
- `src/infrastructure/http/ids.ts`: `requireId` resolves the path id.
- `src/infrastructure/http/request.ts`: `readInput` decodes the body, with `RequestInputDeclaration` for multipart fields.
- `src/infrastructure/http/preconditions.ts`: `withIfMatch` fences the write on `If-Match` for versioned resources. `setEtag` stamps the new `ETag`.
- `src/infrastructure/http/response.ts`: `successResponse` sends the 200.
- `src/infrastructure/object-guards.ts`: `fillOmittedWithNull` fills omitted PUT fields.
- `src/modules/notes/controllers/update-note.ts`: a consumer. The `completeReplace` doc cites a note's `translations` locales as the example.
- `tests/unit/infrastructure/surfaces/create-update-controller.test.ts`: unit tests for this file.
- `tests/unit/infrastructure/http/validation-messages.test.ts` and `scripts/docs/generate-role-matrix.ts` are graph neighbors. Nothing in this file shows how they interact with it.

## Notes
- A malformed or unknown path id is refused before the body is read. The check is `id === undefined`, not falsy, because an `idFrom` tag can normalize to `''`. That is an id matching no row, so `update` answers the 404.
- `readInput` is called with `surface: 'create'` so only the body is read. A path param merged into the object would fail the body's strict schema.
- An `ETag` is set only on PATCH. A PUT answers none (RFC 9110 §9.3.4), and the code comment says `dropUnownedValidators` enforces this.
- On unversioned resources, `If-Match` is ignored, so the route never answers a `412` its contract doesn't declare.
- A nullable field that is not required in the PUT schema is cleared by omission. A non-nullable field has no cleared state, so the PUT schema should mark it `required`. Omitting it is then a 422.
- The module's `update` must turn a `null` in `changes` into `$unset`, not a stored `null` (see `clearedOrValue`).
- `replaceFills` is computed once per controller, not per request.
