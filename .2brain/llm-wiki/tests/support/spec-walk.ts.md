---
source: tests/support/spec-walk.ts
source_sha256: 19d2319393658e39448a8d8d6f66803592a98bb92cb2cdd9533cbb0203a06cb3
context_sha256: 5f6ddbc76a6d557664337b4deb43276a85df80f3bfa50f1585510d0e4de3917e
generated_at: 2026-12-14T13:33:10.417946+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spec-walk.ts

## Purpose
Enumerates every operation declared in `openapi.yaml` so the spec-driven fuzz suite derives its endpoint list from the spec instead of a hand-maintained list. Adding a route to the spec brings it under fuzz coverage automatically. It is intentionally a small walker, not a general OpenAPI library. It resolves `$ref`, request bodies, path and query parameters, and auth requirements. A tripwire, `assertSpecVocabulary`, is meant to fail when the spec uses a keyword the walk silently ignores. The visible part of the file only references that function in a comment, so its implementation is not shown here.

## Key elements
- `HttpMethod` – union of `get | post | put | patch | delete`. A private `METHODS` array holds the same verbs for scanning path items.
- `SchemaNode` – the JSON Schema subset the repo's spec uses. It covers type (including the 3.1 array form), format, enum, numeric, string and array bounds, `pattern`, `required`, `properties`, `items`, `additionalProperties`, `oneOf`/`anyOf`/`allOf` and `$ref`.
- `Operation` – one resolved endpoint:
  - Identity: `path`, `method`, `operationId`.
  - Parameters: `pathParameters`, `pathParameterSchemas`, `queryParameters`, `requiredHeaders`.
  - Bodies: `bodySchema` and `mergePatchSchema` (the `application/merge-patch+json` variant).
  - Flags: `isMultipart` (the fuzzer skips these) and `requiresAuth`.
- `QueryParameter` – `{ name, required, schema }`.
- `readSpec()` – parses `openapi.yaml` once and caches it in a module variable. The file is about 120 KB.
- `resolveSchema(schema, spec?, seen?)` – resolves `$ref`, folds `allOf`, and recurses into `properties`, `items` and object-valued `additionalProperties`. A `seen` set stops self-referential schemas, which resolve to `{ type: 'object' }` on re-entry.
- `isNullable(node)` – true if `type` is `'null'` or an array containing it.
- `mergeAllOf` (internal) – merges `allOf` parts. Later parts win for scalar keywords, and the node's own siblings win over all parts. `properties` are merged and `required` is unioned.
- `foldNullUnion` (internal) – turns `oneOf: [X, {type:'null'}]` into `X` with `'null'` added to its `type`.
- `parametersIn` (internal) – resolves `components.parameters` refs and filters by `query`, `path` or `header`.

## Relationships
- Imports `sampleForPattern` and `usesLookaround` from `./pattern-samples`, which generate values for `pattern` constraints.
- Reads the `x-error-codes` and `components` parts of the spec through its `SpecDocument` type. `components` includes `headers` and `responses`, with `ResponseObject` and `HeaderReference` types.
- It sits in the dependency graph beside these consumers, which presumably import its operation and schema helpers:
  - the fuzz tests (`tests/fuzz/endpoints.fuzz.test.ts`, `negative.fuzz.test.ts`)
  - the contract tests
  - the cross-cutting tests (error declarations, responses never null, limiters before idempotency key, replace/patch parity)
  - the integration tests (`malformed-ids`, `method-not-allowed`)
  - support modules (`customer-routes`, `etag-answers`, `response-contract`)
  
  The visible portion does not show the exact imports.

## Notes
- The spec path is built as `path.join(__dirname, '..', '..', 'openapi.yaml')`, so it resolves two directories above `tests/support`, at the repository root. The file's own comment calls this the root bundle, built by `npm run contracts:bundle`. It is a generated artifact, so run that script if it is missing.
- Keep the walker small. If the spec starts needing `discriminator`, callbacks or links, the file's own guidance is to use a real tool rather than extend this one.
- `resolveSchema` creates a fresh `seen` set per branch (`new Set(seen)`), so only true ancestor cycles are cut. Sibling reuse of a schema is not.
- `anyOf` appears in `SchemaNode`, but the visible resolution code does not fold it.
