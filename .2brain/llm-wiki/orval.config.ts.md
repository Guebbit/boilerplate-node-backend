---
source: orval.config.ts
generated_at: 2026-12-19T06:00:22.777996+00:00
model: claude-code:claude-sonnet-5-5
---

# orval.config.ts

## Purpose
Orval configuration that generates typed models and Zod validators from `openapi.yaml`. The project only consumes generated TS types and Zod schemas, with no in-repo HTTP client, so a single config block with the `zod` client covers both needs.

## Key elements
- **Default export (`defineConfig`)**: contains one target, `zodSchemas`.
- **`input`**: `./openapi.yaml`.
- **`output.mode: 'single'`**: puts everything in one file.
- **`output.target`**: the Zod validators output file under `./api.generated/` (imported as `@api/schemas.zod`).
- **`output.schemas`**: `./api.generated/models`, the raw TS model interfaces (imported as `@api/models`). These are generated regardless of client choice.
- **`output.client: 'zod'`**: generates schemas and types only, with no operation-calling functions. Comments in the file list the other client options (fetch, axios, react-query, hono, mcp and so on) and explain why they don't apply here.
- **`override.zod.strict`**: `{ query: true, body: true, response: true }`. Objects are generated as strict, so unknown keys are rejected instead of silently stripped by plain `zod.object`.
- **`override.zod.generateEachHttpStatus: true`**: emits one schema per documented status, such as `Login200Response` and `Login422Response`, rather than one per operation.

## Relationships
No graph neighbors, so there are no tracked dependencies on other files. The config reads its input spec by path and writes generated output under `api.generated/`.

## Notes
- Strict `response` is what lets the contract judge catch over-serialization. Strict `query` means an undeclared or misspelled query parameter gets a 422 instead of being dropped, which could otherwise return unfiltered results.
- `generateEachHttpStatus` is needed because otherwise only the success branch gets a schema. Error responses such as 401 and 422 could then not be validated against their declared shapes.
- The strictness settings assume every fragment in the spec declares `additionalProperties: false`.
- Output goes to `api.generated/`. This is generated code and shouldn't be edited by hand.
