---
source: scripts/contracts/openapi-document.ts
source_sha256: 0d919cdff011a595de225b47baefa8e0849ef1ff62a06d996fac1204c36e100d
context_sha256: f22c046394b9189d06c0216051116e320d7e7fb3ab5de46b0e7c379ff0e0e48f
generated_at: 2026-12-29T05:05:24.288314+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-document.ts

## Purpose
The shared foundation for the contract bundler steps that operate on the bundled `openapi.yaml`. It defines the document type, the list of HTTP methods an operation can sit under, a parse guard, and one walk over all operations. Types and the method list come from `openapi-types`, so no step keeps its own copy of what an OpenAPI document looks like.

## Key elements
- `OpenApiDocument`: an OpenAPI 3.1 document (`OpenAPIV3_1.Document`) extended with the vendor keys the steps read and write.
  - Operation-level keys: `x-cache`, `x-module` (stamped by the bundler) and `x-error-codes` (by HTTP status).
  - Root-level keys: `x-app-level-responses`, `x-app-level-headers`, `x-image-upload-types`, `x-error-codes` and `x-tagGroups`.
  - `x-app-level-headers` and `x-image-upload-types` are typed `unknown`. The step that reads each one checks it.
- `Step`: the type of a bundler step, `(document) => void`. A step edits the parsed document in place and never touches text. The bundler parses once, runs the steps in order and stringifies once.
- `Operation` and `OperationEntry`: an operation object, and an operation together with its `route` and `method`.
- `AppLevelResponse`: an entry of `x-app-level-responses`. It holds a `response` name and an `appliesTo` of `all`, `requestBody` or `requestBodyOrBodyless`.
- `ErrorCodeEntry`: one declared error code, with `status`, `description` and an optional `scope: 'app'`. `app` marks a code any operation may send. Every other code must be listed on at least one operation's `x-error-codes`.
- `HTTP_METHODS`: all values of `OpenAPIV3.HttpMethods`.
- `WRITE_METHODS`: `post`, `put`, `patch` and `delete`. These are the methods a client may send a body to.
- `isHttpMethod(key)`: a type guard for whether a path-item key is an HTTP method. It rules out keys such as `parameters`, `summary` and `$ref`.
- `parseOpenApi(bundled)`: parses YAML text with `yaml`. It throws `[openapi] the bundled document did not parse to an object.` if the result is not a plain object. Arrays and null are rejected too.
- `operationsOf(document)`: flattens `paths` into `OperationEntry[]`, one per `paths.<route>.<method>` that holds an operation.
- `securityOpenMethods(pathItem)`: returns the upper-case methods of one path whose operation declares `security: []`. They come back in `HTTP_METHODS` order.

## Relationships
- The neighbours in `scripts/contracts/` are the bundler steps and helpers: `cookie-auth`, `fill-enum`, `generate-redirect-query`, `generate-request-content-types`, `image-upload-encoding`, `installed-schemes`, `openapi-bundle`, `openapi-extensions`, `permission-security`, `prune-unused` and `response-headers`. They are linked to this file through the dependency graph. They are presumably where `OpenApiDocument`, `Step` and the walkers are consumed. Only the file's own header (`docs/build/contract-fragmentation.md#the-flow`) is visible here, so confirm exact usage in each file.
- The unit tests for `cookie-auth`, `fill-enum`, `image-upload-encoding` and `installed-schemes` sit in `tests/unit/scripts/contracts/`. They are related through the graph, and this file's types and helpers are likely what they build on.
- This file imports only `openapi-types` and `yaml`. It imports nothing from the other contract scripts.

## Notes
- `parseOpenApi` checks only that the result is an object. It then casts to `OpenApiDocument`. The steps that read the document check its structure.
- `securityOpenMethods` counts only an explicit empty `security: []`. An operation that omits `security`, or one like `[{}, bearerAuth]` (a guest is fine, a sign-in also accepted), does not count.
- `operationsOf` skips path-item keys that are not HTTP methods. Only real operations collect responses.
- `isHttpMethod` is exported, but `operationsOf` and `securityOpenMethods` iterate `HTTP_METHODS` directly.
