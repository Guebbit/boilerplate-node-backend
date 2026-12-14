---
source: tests/unit/scripts/contracts/openapi-document.test.ts
source_sha256: eab1ee67ff7c08605a147c48be54a419b856150c2962b107316405a4d3f0dce1
context_sha256: c4bd554f18d5271fc4bb38b9139eae2deecf74ddb753db46abe3219ffa2e5889
generated_at: 2026-12-14T09:22:38.398622+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/openapi-document.test.ts

## Purpose
Unit tests for the shared OpenAPI helpers in `scripts/contracts/openapi-document.ts`: the parse guard and the operation walk used by every bundler step. They use minimal YAML-built documents and check what the guard rejects, which path-item keys count as operations, and which methods are security-open.

## Key elements
- **`parseOpenApi` tests**: a YAML object round-trips to the equivalent document. A scalar, a list, or empty text each throws an error matching `/did not parse to an object/`.
- **`operationsOf` tests**: returns `{ route, method }` entries. For a path item with `parameters`, `summary`, `get` and `delete`, only `get /widgets/{id}` and `delete /widgets/{id}` are listed. An empty path item contributes nothing, and a document with no `paths` returns `[]`.
- **`pathItemOf` (local helper)**: builds a minimal document with a single `/x` path item and returns that item from `parseOpenApi(...).paths`.
- **`securityOpenMethods` tests**: only methods declaring `security: []` are returned, as uppercase names (`['POST']`). Methods with `[{}, { bearerAuth: [] }]`, `[{ bearerAuth: [] }]`, or no `security` key are excluded. A path item with no operations returns `[]`.

## Relationships
Imports `parseOpenApi`, `operationsOf` and `securityOpenMethods` from `scripts/contracts/openapi-document.ts`, the only module under test. It uses the `yaml` package's `stringify` to build the inputs.

## Notes
- Tests use global `describe`/`it`/`expect` with no explicit import, so they rely on the test runner's globals.
- A `security` list containing an empty requirement object (`[{}, ...]`) is not treated as security-open. Only a literal empty array is.
