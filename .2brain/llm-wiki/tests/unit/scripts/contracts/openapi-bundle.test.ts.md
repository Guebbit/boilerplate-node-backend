---
source: tests/unit/scripts/contracts/openapi-bundle.test.ts
source_sha256: 75f582c42661689f49dcf4877eabfccbac0f7cbcb3d4c7e10dc302f7615c27ae
context_sha256: ada01289bc52109c643cee77c4bc8cbb76cb9dd490ea18812059098b64bc9fd1
generated_at: 2026-12-14T09:22:33.565141+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/openapi-bundle.test.ts

## Purpose
Unit tests for the post-bundle transformation steps exported from `scripts/contracts/openapi-bundle.ts`. Each step is driven with a tiny hand-built `OpenApiDocument` instead of the real `openapi.yaml`, so the tests check each step's rule (merge, stamp, publish, versioning) rather than the current contents of any real operation.

## Key elements
- **`withAppLevelResponses` suite**: uses a `bundle(paths)` helper that supplies an `x-app-level-responses` block (429 `all`, 400 `requestBody`, 415 `requestBodyOrBodyless`). It covers:
  - 429 is merged into every operation, while 400 is added only to operations with a `requestBody`.
  - A DELETE without a body gets 415, but a GET without a body does not.
  - A response the operation already declares (such as its own 429 `$ref`) is never overwritten.
  - Non-operation path-item fields such as `parameters` are left untouched.
  - The `x-app-level-responses` key is removed from the output.
  - It throws if the root has no `x-app-level-responses`.
- **`withModuleStamps` suite**: sets `x-module` on every operation of a path that the supplied map assigns to a module. Unmapped paths (for example a `system` path) stay unstamped, and non-operation fields are untouched.
- **`isErrorCodeEntry` suite**: a table-driven type guard test. Entries with `status` and `description` (optionally `scope: 'app'`) are accepted. Entries with a missing `status`, a missing `description`, or an unknown scope such as `worker` are refused.
- **`withErrorCodes` suite**: publishes the collected catalogue as `x-error-codes` with the keys sorted. It throws if `components.schemas.ErrorItem` is missing.
- **`withVersionedResources` suite**: acts on the operations listed in a path item's `x-versioned` marker, using the `versionedPath(marker)` and `run(paths)` helpers.
  - A listed read or PATCH 200 gets an `ETag` header via `$ref`.
  - A listed write gets an `IfMatchHeader` parameter appended after its own parameters, plus a 412 response.
  - A listed DELETE gets the 412 but no `ETag`.
  - Unlisted operations are left unchanged.
  - It throws for a method the path does not declare ("does not declare") or for a method it cannot version, such as `options` ("cannot name options").
  - A listed `post` gets `ETag` and `Content-Location` on every 2xx, and no `If-Match` or 412 (the visible part of this test is cut off).
- **Helpers**: `parsedResult`, `stampBundle`, `stampedResult`, `errorCodesBundle`, `errorCodesResult`, `versionedPath` and `run`. Each builds a document, applies one step, and returns the document for assertions.

## Relationships
- Imports `withAppLevelResponses`, `withModuleStamps`, `withErrorCodes`, `isErrorCodeEntry`, `withVersionedResources`, and `checkOperationErrorCodes` from `scripts/contracts/openapi-bundle.ts`. That module is the code under test. `checkOperationErrorCodes` is imported, but the visible portion of the file does not use it.
- Imports the `OpenApiDocument` type from `scripts/contracts/openapi-document.ts` and uses it to type the stub documents.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to cast partial literals to `OpenApiDocument` without building full documents.

## Notes
- The steps mutate the document in place. The helpers call the step and then return the same document object.
- The `bundle()` fixture mimics the shape `compile()` passes to these steps, so a test that omits `x-app-level-responses` exercises the throw path.
