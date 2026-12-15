---
source: tests/unit/scripts/contracts/openapi-document.test.ts
source_sha256: eab1ee67ff7c08605a147c48be54a419b856150c2962b107316405a4d3f0dce1
context_sha256: c4bd554f18d5271fc4bb38b9139eae2deecf74ddb753db46abe3219ffa2e5889
generated_at: 2026-12-14T14:08:06.803389+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/openapi-document.test.ts

## Purpose
Unit tests for the shared OpenAPI helpers in `scripts/contracts/openapi-document.ts`: the parse guard (`parseOpenApi`), the operation walk (`operationsOf`), and `securityOpenMethods`. The tests use minimal YAML-stringified documents and check what the guard refuses and which path-item keys count as operations.

## Key elements
- **`parseOpenApi` tests**
  - A YAML object returns the parsed document unchanged.
  - A scalar, a list, or empty text throws an error matching `/did not parse to an object/`.
- **`operationsOf` tests**
  - Each operation is listed with its `route` and `method`.
  - Non-operation path-item keys (`parameters`, `summary`) are skipped, and an empty path item (`/empty`) yields nothing.
  - Results come out in declaration order: `get /widgets/{id}`, then `delete /widgets/{id}`.
  - A document with no `paths` yields `[]`.
- **`pathItemOf` (local helper)** — builds a one-path (`/x`) document, parses it with `parseOpenApi`, and returns its path item.
- **`securityOpenMethods` tests**
  - Only methods that declare `security: []` are returned, upper-cased (`['POST']`).
  - Methods with `security: [{}, { bearerAuth: [] }]`, with `security: [{ bearerAuth: [] }]`, or with no `security` key are not returned.
  - A path item with no operations returns `[]`.

## Relationships
- Imports `parseOpenApi`, `operationsOf`, and `securityOpenMethods` from `scripts/contracts/openapi-document.ts`, which is the only module under test.
- Uses the `yaml` package's `stringify` to build inputs.

## Notes
- The header comment calls these helpers the single parse guard and operation walk shared by every bundler step.
- A `security` list containing an empty object (`[{}, ...]`) does not count as open in these tests. Only an empty array does.
