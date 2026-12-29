---
source: scripts/contracts/openapi-document.ts
source_sha256: 0d919cdff011a595de225b47baefa8e0849ef1ff62a06d996fac1204c36e100d
context_sha256: f22c046394b9189d06c0216051116e320d7e7fb3ab5de46b0e7c379ff0e0e48f
generated_at: 2026-12-29T05:52:00.902698+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-document.ts

## Purpose
The shared foundation for the contract bundler steps that work on the bundled `openapi.yaml`. It defines the parsed-document type, the list of HTTP methods an operation can sit under, one parse guard and one walk over all operations. Types and the method list come from `openapi-types`, so no step keeps its own copy of what an OpenAPI document looks like.

## Key elements
- `OpenApiDocument`: an OpenAPI 3.1 document (`OpenAPIV3_1.Document`) extended with the vendor keys the steps read and write. Root keys: `x-app-level-responses`, `x-app-level-headers`, `x-image-upload-types`, `x-error-codes` and `x-tagGroups`. Operation keys: `x-cache`, `x-module` and `x-error-codes`.
- `Step`: the type of a bundler step, `(document) => void`. A step edits the parsed document in place. The bundler parses once, runs the steps in order and stringifies once.
- `Operation` and `OperationEntry`: an operation object, and an operation paired with its `route` and `method`.
- `AppLevelResponse`: an entry of `x-app-level-responses`. It has a `response` name and an `appliesTo` value of `all`, `requestBody` or `requestBodyOrBodyless`.
- `ErrorCodeEntry`: one error code's declaration, with `status`, `description` and an optional `scope: 'app'`. `app` marks a code any operation may send. Every code without it must be listed on at least one operation's `x-error-codes`.
- `HTTP_METHODS`: the values of `OpenAPIV3.HttpMethods`.
- `WRITE_METHODS`: `post`, `put`, `patch` and `delete`. These are the methods that may carry a body.
- `isHttpMethod(key)`: a type guard that tells an HTTP method key from other path-item keys such as `parameters`, `summary` or `$ref`.
- `parseOpenApi(bundled)`: parses YAML text with `yaml`. It throws `[openapi] the bundled document did not parse to an object.` if the result is not a non-array object. The cast to `OpenApiDocument` is not checked structurally here. The steps that read the document do that.
- `operationsOf(document)`: flattens `paths` into an `OperationEntry[]`, with one entry per route and method that holds an operation.
- `securityOpenMethods(pathItem)`: the upper-case methods of one path whose operation declares `security: []`, in `HTTP_METHODS` order.

## Relationships
The neighbors in `scripts/contracts/` are the bundler steps and helpers: `cookie-auth`, `fill-enum`, `generate-redirect-query`, `generate-request-content-types`, `image-upload-encoding`, `installed-schemes`, `openapi-bundle`, `openapi-extensions`, `permission-security`, `prune-unused` and `response-headers`. They share this file's document type, `Step` type and operation walk. This file imports only `openapi-types` and `yaml`, and none of its neighbors. The unit tests for `cookie-auth`, `fill-enum`, `image-upload-encoding` and `installed-schemes` sit under `tests/unit/scripts/contracts/`.

## Notes
- `securityOpenMethods` counts only an explicit empty `security: []`. An operation that omits `security`, or lists schemes, does not count. `[{}, bearerAuth]` means a guest is fine and a sign-in is also accepted.
- `x-app-level-headers` and `x-image-upload-types` are typed `unknown` on purpose. The step that reads each one checks it.
- Only keys in `HTTP_METHODS` are treated as operations, so other path-item keys never collect responses.
- The design is described in `docs/build/contract-fragmentation.md#the-flow`.
