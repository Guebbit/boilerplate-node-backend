---
source: scripts/contracts/openapi-document.ts
source_sha256: 0d919cdff011a595de225b47baefa8e0849ef1ff62a06d996fac1204c36e100d
context_sha256: 7a9691f5d46f9de6f8aaf78ba0daa5b811f84f2b446503690d91c35292a3bad2
generated_at: 2026-12-14T10:02:40.338877+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-document.ts

## Purpose

The shared foundation for every step that edits the bundled `openapi.yaml`. It defines the document type (with the project's vendor extensions), the list of HTTP methods an operation can sit under, a parse guard, and a single walk over the operations. Types and the method list come from `openapi-types`, so no step keeps its own copy of what an OpenAPI document looks like.

## Key elements

- `OpenApiDocument`: an OpenAPI 3.1 document, extended with the root vendor keys (`x-app-level-responses`, `x-app-level-headers`, `x-image-upload-types`, `x-error-codes`, `x-tagGroups`). Operations also carry `x-cache`, `x-module` and `x-error-codes`.
- `Step`: `(document) => void`. A bundler step edits the parsed document in place. The bundler parses once, runs the steps in order and stringifies once, so a step never touches text.
- `Operation`, `OperationEntry`: an operation object, and an operation paired with its `route` and `method`.
- `AppLevelResponse`: an entry of `x-app-level-responses`. It names the shared `response` and says which operations get it (`appliesTo`: `all`, `requestBody` or `requestBodyOrBodyless`).
- `ErrorCodeEntry`: an error code's `status` and `description`. `scope: 'app'` marks a code any operation may send. Every code without it must be listed on at least one operation's `x-error-codes`.
- `HTTP_METHODS`: the values of `OpenAPIV3.HttpMethods`. Keys such as `parameters`, `summary` and `$ref` are not operations.
- `WRITE_METHODS`: `post`, `put`, `patch`, `delete`. These are the methods that may carry a body.
- `isHttpMethod(key)`: a type guard for whether a path-item key names an HTTP method.
- `parseOpenApi(bundled)`: parses YAML text with `yaml` and throws `[openapi] the bundled document did not parse to an object.` unless the result is a non-array object. The cast to `OpenApiDocument` is unchecked.
- `operationsOf(document)`: flattens `paths` into one `OperationEntry` per `paths.<route>.<method>` that holds an operation.
- `securityOpenMethods(pathItem)`: the upper-case methods of one path whose operation declares `security: []`, in `HTTP_METHODS` order.

## Relationships

The `scripts/contracts/` neighbors (`cookie-auth.ts`, `fill-enum.ts`, `generate-redirect-query.ts`, `generate-request-content-types.ts`, `image-upload-encoding.ts`, `openapi-bundle.ts`, `openapi-extensions.ts`, `permission-security.ts`, `prune-unused.ts`, `response-headers.ts`) sit in the same dependency graph as this file. This file imports nothing from them. It exports the types and helpers they share, such as `Step`, `OpenApiDocument`, `operationsOf` and `HTTP_METHODS`. `openapi-bundle.ts` is the bundler that parses once, runs the steps and stringifies once. Several steps read root keys that this file types as `unknown` (`x-app-level-headers`, `x-image-upload-types`) and check them themselves.

The tests in `tests/unit/scripts/contracts/` cover this file directly (`openapi-document.test.ts`) or the steps and bundler that build on it.

## Notes

- `securityOpenMethods` treats only an explicitly empty `security` array as "no sign-in". An omitted `security`, or one listing schemes such as `[{}, bearerAuth]`, does not count.
- `parseOpenApi` checks only that the result is an object. The steps that read the vendor keys check their structure.
