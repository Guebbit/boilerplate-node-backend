---
source: scripts/contracts/openapi-document.ts
source_sha256: 0d919cdff011a595de225b47baefa8e0849ef1ff62a06d996fac1204c36e100d
context_sha256: 7a9691f5d46f9de6f8aaf78ba0daa5b811f84f2b446503690d91c35292a3bad2
generated_at: 2026-12-14T07:13:06.826485+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-document.ts

## Purpose

The shared foundation for every step that edits the bundled `openapi.yaml`. It defines the document type, the list of HTTP methods an operation can sit under, one parse guard, and one walk over all operations. Types and the method list come from `openapi-types`, so no step keeps its own copy of what an OpenAPI document looks like.

## Key elements

- `OpenApiDocument`: an OpenAPI 3.1 document, extended with the vendor keys the bundler steps read and write.
  - Operation-level keys: `x-cache`, `x-module` and `x-error-codes`.
  - Root-level keys: `x-app-level-responses`, `x-app-level-headers`, `x-image-upload-types`, `x-error-codes` and `x-tagGroups`.
  - `x-app-level-headers` and `x-image-upload-types` are typed `unknown`, because the step that reads each one checks it.
- `Step`: `(document) => void`. A step edits the parsed document in place. The bundler parses once, runs the steps in order and stringifies once, so a step never touches text.
- `Operation` and `OperationEntry`: an operation object, and an operation paired with its `route` and `method`.
- `AppLevelResponse`: one entry of `x-app-level-responses`. It holds the shared `response` name and an `appliesTo` value of `'all'`, `'requestBody'` or `'requestBodyOrBodyless'`.
- `ErrorCodeEntry`: one entry of the `x-error-codes` catalogue. It holds `status` and `description`, plus an optional `scope: 'app'`. `scope: 'app'` marks a code any operation may send. Every code without it must be listed on at least one operation's `x-error-codes`.
- `HTTP_METHODS`: the values of `OpenAPIV3.HttpMethods`.
- `WRITE_METHODS`: `post`, `put`, `patch` and `delete`, the methods that may carry a body.
- `isHttpMethod(key)`: a type guard for whether a path-item key names an HTTP method.
- `parseOpenApi(bundled)`: parses YAML text. It throws `[openapi] the bundled document did not parse to an object.` if the result is not a non-null, non-array object.
- `operationsOf(document)`: flattens `paths` into `OperationEntry[]`, one entry per method that holds an operation.
- `securityOpenMethods(pathItem)`: returns the upper-case methods whose operation declares `security: []`, in `HTTP_METHODS` order.

## Relationships

- The neighbors are the other steps in `scripts/contracts/`: `cookie-auth`, `fill-enum`, `generate-redirect-query`, `generate-request-content-types`, `image-upload-encoding`, `openapi-extensions`, `permission-security`, `prune-unused` and `response-headers`. They are expected to take their types and helpers (`OpenApiDocument`, `Step`, `operationsOf` and so on) from this module. `openapi-bundle.ts` is the bundler that parses the document once and runs the steps. Only the module's own header comment states this, so the imports in the neighbors are not verified here.
- The tests in `tests/unit/scripts/contracts/` cover this module (`openapi-document.test.ts`) and several of its consumers.
- Its only external dependencies are `openapi-types` and `yaml`.

## Notes

- `parseOpenApi` only checks that the result is an object. It casts to `OpenApiDocument` without validating the shape, and the steps that read each key check it themselves.
- Only a path-item key that is an HTTP method counts as an operation. `parameters`, `summary` and `$ref` are skipped, so they never collect responses.
- `securityOpenMethods` matches only an explicit empty `security: []`. An operation that omits `security`, or lists schemes such as `[{}, bearerAuth]`, is not counted as open.
- The header's `@see` points to the flow section of the contract-fragmentation build doc, which is not part of the neighbors listed here. Fragment handling lives in `scripts/contracts/fragments.ts`.
