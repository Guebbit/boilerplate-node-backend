---
source: tests/support/spec-walk.ts
source_sha256: 19d2319393658e39448a8d8d6f66803592a98bb92cb2cdd9533cbb0203a06cb3
context_sha256: 38fa538c162281a0774029ec9cc77a9f68a24addd4ce06119fbd95f889683c3b
generated_at: 2026-12-14T08:52:34.340633+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-walk.ts

## Purpose
Enumerates every operation in `openapi.yaml` so spec-driven tests and fuzzers derive their endpoint list from the spec instead of a hand-written one. Add a route to the spec and the suites cover it on the next run. It is deliberately a small OpenAPI reader, not a general library: it resolves `$ref`, reads request bodies, path, query and header parameters, and reports whether an operation needs a token. `assertSpecVocabulary` is the tripwire that fails when the spec uses a keyword the walk silently ignores.

## Key elements
- `HttpMethod` – union of `'get' | 'post' | 'put' | 'patch' | 'delete'`, the verbs scanned in path items.
- `SchemaNode` – the JSON Schema subset the repo's spec uses (`type` including the 3.1 array form, `format`, `enum`, numeric/string/array bounds, `pattern`, `required`, `properties`, `items`, `additionalProperties`, `oneOf`/`anyOf`/`allOf`, `$ref`).
- `Operation` – one resolved endpoint:
  - `path`, `method` and `operationId`
  - `pathParameters` and `pathParameterSchemas`
  - `queryParameters`
  - `requiredHeaders`
  - `bodySchema` (`application/json`) and `mergePatchSchema` (`application/merge-patch+json`)
  - `isMultipart`
  - `requiresAuth`
- `QueryParameter` – `{ name, required, schema }` for one `in: query` parameter.
- `readSpec()` – parses `openapi.yaml` (two directories above this file) once and caches it.
- `resolveSchema(schema, spec?, seen?)` – resolves `$ref`, folds `allOf` via `mergeAllOf`, and folds `oneOf: [X, {type:'null'}]` into `X` with `'null'` added to its `type`. It recurses through `properties`, `items` and `additionalProperties`. The `seen` set guards against self-referential schemas, which resolve to `{ type: 'object' }`.
- `isNullable(node)` – true when a resolved node's `type` is or includes `'null'`.
- `parametersIn(...)` – internal helper that resolves `components.parameters` refs and filters by location (`query`, `path`, `header`).
- Internal helpers `mergeAllOf`, `foldNullUnion` and `isNullSchema` back `resolveSchema`.
- The `SpecDocument`, `ParameterObject` and `ResponseObject` interfaces describe the slice of the document the walk reads. `SpecDocument` includes `x-error-codes` and `components.{schemas,parameters,headers,responses}`.
- The rest of the file (the operation-listing function and `assertSpecVocabulary`) lies beyond the visible portion and is not described here.

## Relationships
- Imports `sampleForPattern` and `usesLookaround` from `pattern-samples.ts`.
- Sits alongside other support modules in `tests/support/` (`spec-arbitraries.ts`, `spec-ids.ts`, `response-contract.ts`, `etag-answers.ts`) in the dependency graph.
- Neighbouring test files under `tests/contract/`, `tests/cross-cutting/`, `tests/fuzz/` and `tests/integration/` sit in its graph neighborhood, including the endpoint and negative fuzzers and the malformed-ID and method-not-allowed tests. Per the header comment, the fuzzers' endpoint list is derived from this walk.
- `scripts/mutation/ci/merge.ts` is also a neighbor.

## Notes
- The file reads `openapi.yaml`, the bundle built by `npm run contracts:bundle`, using the `yaml` package.
- The file's own comments say it should not grow into a full OpenAPI implementation. Hard features such as `discriminator`, callbacks and links call for a real tool instead.
- In `mergeAllOf`, a node's own sibling keywords override its `allOf` parts, because the spec writes `type` beside an `allOf: [$ref]` wrapper on purpose. Among parts, the last scalar wins. `properties` are merged and `required` is unioned.
- Multipart operations are flagged (`isMultipart`) and skipped by the fuzzer.
- `readSpec` caches the roughly 120 KB parsed document at module level, so tests share one parse.
