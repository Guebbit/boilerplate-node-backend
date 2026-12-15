---
source: src/infrastructure/surfaces/create-update-controller.ts
source_sha256: 4b564cee2280acb812e13b3134325db5c8f23b965d0bb959f351bf8cac8680c2
context_sha256: 95c6694e8f435c3e093780193ec41d7352634f17cc6b9946e36c75fa6b62e91d
generated_at: 2026-12-14T11:02:02.787399+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-update-controller.ts

## Purpose
Provides the shared update controller for resources that accept both PUT (replace) and PATCH (merge). Both verbs run one pipeline. Only the front of it differs: the body schema, and whether omitted fields are filled with `null`. Each module supplies a spec describing what is entity-specific.

## Key elements
- `createUpdateController(spec)`: returns `{ replace, update }`, two named Express handlers (PUT and PATCH) built over one shared pipeline.
- `createPatchController(spec)`: builds a PATCH-only handler, for resources whose body cannot be the whole record. Nothing can clear the rest, because no PUT is offered.
- `clearableFields(schema)`: lists the field names whose schema accepts `null` (via `safeParse(null)`). A PUT clears these when it omits them.
- `UpdateIdSource`: where the row id comes from. It is either a path param (`notFoundKey`, optional `idParam`) or `idFrom(request)` for routes with no id in the path. The two forms are mutually exclusive.
- `PatchControllerSpec`: the per-entity spec.
  - `entity` names the handlers.
  - `versioned` controls `If-Match`/`412` handling.
  - `patchSchema` validates the body.
  - `input` declares multipart string fields.
  - `update(id, changes, request)` is the module's merge. It returns a `ServiceResult`.
  - `present(row, request)` shapes the response.
- `UpdateControllerSpec`: `PatchControllerSpec` plus the following.
  - `replaceSchema` validates the PUT body.
  - Optional `completeReplace(id, changes)` nulls stored map keys that the body left out, such as a note's `translations` locales.
  - Optional `keptWhenOmitted`: fields that are kept when omitted on a PUT, though the schema accepts `null`. An example is an uploaded `imageUrl`.
- `pipelineOf` (internal): builds the handler. Its steps are:
  1. Resolve the id.
  2. Read the body with `readInput` (surface `'create'`).
  3. Validate with `parseBody`.
  4. `fillOmittedWithNull`.
  5. Optionally run `complete`.
  6. Call `update`, wrapped in `withIfMatch` when `versioned`.
  7. Return the refusal if `refused`. Otherwise set the ETag on PATCH only, `present` the row, and send it as a 200.
  8. Route any error through `catchAs`.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `catchAs`, `namedHandler`, `operationName`, `parseBody`, `refused` and `ServiceResult`.
- `src/infrastructure/http/request.ts` supplies `readInput` and `RequestInputDeclaration`.
- `src/infrastructure/http/ids.ts` supplies `requireId`, which sends the not-found refusal for a malformed or unknown path id.
- `src/infrastructure/http/preconditions.ts` supplies `withIfMatch` and `setEtag`.
- `src/infrastructure/http/response.ts` supplies `successResponse`.
- `src/infrastructure/object-guards.ts` supplies `fillOmittedWithNull`.
- The per-module controllers `src/modules/account/controllers/update-account.ts`, `src/modules/locales/controllers/update-locale.ts`, `src/modules/notes/controllers/update-note.ts`, `src/modules/users/controllers/update-user.ts` and `src/modules/webhooks/controllers/update-subscription.ts` are the consumers. They supply a spec.
- `tests/unit/infrastructure/surfaces/create-update-controller.test.ts` covers the file.
- `scripts/docs/generate-role-matrix.ts` is a graph neighbor. Nothing in this file shows how the two interact.

## Notes
- `null` in `changes` means "clear this field". The module's `update` must turn it into `$unset` rather than storing `null` (see `clearedOrValue`).
- Unversioned resources ignore `If-Match` entirely, so they never answer an undeclared `412`.
- Only PATCH sets an `ETag` on the response. PUT answers none (RFC 9110 §9.3.4), and `dropUnownedValidators` enforces this.
- The id check is `=== undefined`, not falsy. An `idFrom` value can normalize to `''`, which matches no row and gets the update's own 404.
- The body is read with surface `'create'` (body only) because a path param merged into it would fail the strict body schema.
- A PUT field that cannot be `null` should be `required` in the replace schema. If it is unrequired anyway, it is left unchanged and never cleared.
- `replaceFills` is computed once per controller, not per request.
- The cast of the filled body to `TPatch['_output']` relies on every filled field being one the PUT schema accepts `null` for.
