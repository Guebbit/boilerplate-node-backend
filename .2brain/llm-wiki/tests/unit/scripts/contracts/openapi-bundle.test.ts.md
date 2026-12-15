---
source: tests/unit/scripts/contracts/openapi-bundle.test.ts
source_sha256: 75f582c42661689f49dcf4877eabfccbac0f7cbcb3d4c7e10dc302f7615c27ae
context_sha256: ada01289bc52109c643cee77c4bc8cbb76cb9dd490ea18812059098b64bc9fd1
generated_at: 2026-12-14T14:08:01.692310+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/openapi-bundle.test.ts

## Purpose
Unit tests for the post-bundle transformation steps in `scripts/contracts/openapi-bundle.ts`. Each step is driven with a minimal hand-built `OpenApiDocument` instead of the real `openapi.yaml`, so the tests pin down the merge and stamping rules themselves rather than any particular operation's current responses.

## Key elements
- **`bundle(extra)` / `parsedResult(document)`**: build a small document with an `x-app-level-responses` instruction block (429 `all`, 400 `requestBody`, 415 `requestBodyOrBodyless`) and run `withAppLevelResponses` on it.
- **`describe('withAppLevelResponses')`**: checks the following.
  - 429 is merged into bodiless operations.
  - 400 is merged only into operations that declare a `requestBody`.
  - A bodiless DELETE gets 415 and a bodiless GET does not.
  - An operation's own response, such as a `$ref` 429, is never overwritten.
  - Non-operation path-item fields such as `parameters` are left alone.
  - The `x-app-level-responses` key is deleted from the result.
  - The step throws if the key is missing.
- **`stampBundle` / `stampedResult` and `describe('withModuleStamps')`**: check that every operation on a mapped path gets `x-module`. Unmapped paths (e.g. a `system` path) stay unstamped, and non-operation fields are untouched.
- **`errorCodesBundle` / `errorCodesResult`**: helpers that run `withErrorCodes` against a document with a stub `ErrorItem` schema.
- **`describe('isErrorCodeEntry')`**: a table-driven test of the type guard. It accepts entries with `status` and `description`, optionally with `scope: 'app'`. It refuses entries with a missing field or an unknown scope such as `worker`.
- **`describe('withErrorCodes')`**: checks that the catalogue is published as `x-error-codes` with sorted keys, and that the step throws if the bundle has no `ErrorItem` schema.
- **`versionedPath(marker)` / `run(paths)` and `describe('withVersionedResources')`**: drive the step on a `/widgets/{id}` path item with an `x-versioned` marker.
  - A listed read or PATCH gets an `ETag` header ref on its 200.
  - A listed write gets an `IfMatchHeader` parameter, appended after its own parameters, plus a 412.
  - A listed DELETE gets the 412 but no `ETag`.
  - Unlisted operations are untouched.
  - The step throws for a method the path does not declare, or for one that is not a read, write or post (e.g. `options`).
  - A listed `post` gets `ETag` and `Content-Location` on 2xx responses, with no `If-Match` or 412. The visible content stops partway through this case.
- Also imports `checkOperationErrorCodes` and `withNotModified` from the bundle module. Their tests are not in the visible portion.

## Relationships
- **`scripts/contracts/openapi-bundle.ts`**: the module under test. It supplies `withAppLevelResponses`, `withModuleStamps`, `withErrorCodes`, `isErrorCodeEntry`, `withVersionedResources`, `withNotModified` and `checkOperationErrorCodes`.
- **`scripts/contracts/openapi-document.ts`**: supplies the `OpenApiDocument` type used to type the fixtures.
- **`tests/support/stub.ts`**: supplies `asStub` (imported via the `@tests/stub` alias), which casts the partial literal documents to `OpenApiDocument`.

## Notes
- The steps mutate the document in place. The `parsedResult`, `stampedResult` and `errorCodesResult` helpers call the step and return the same document so assertions can read it.
- Fixtures are deliberately partial and cast with `asStub`, so they do not satisfy the full document type.
