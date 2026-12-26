---
source: orval.config.ts
source_sha256: e52730e5f9646ea3c653717aef2d987f949e738a2e4a61abe8003a391efa7afd
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:27:11.458381+00:00
model: claude-code:claude-sonnet-5-5
---

# orval.config.ts

## Purpose
Orval configuration that generates typed models and Zod validators from an OpenAPI spec. The project only consumes generated TS types and Zod schemas, with no in-repo HTTP client, so a single `zod` block covers both needs.

## Key elements
- **Default export (`defineConfig`)**: defines one config entry, `zodSchemas`.
- **`input`**: the OpenAPI spec file, `./openapi.yaml`.
- **`output.mode: 'single'`**: puts everything in one file.
- **`output.target`**: output path for the generated Zod validators.
- **`output.schemas`**: output directory for the raw model interfaces, exposed as `@api/models`.
- **`output.client: 'zod'`**: generates schemas and types only, with no call functions. The inline comments list the other clients (fetch, axios, react-query, hono, mcp, and so on) and say why they aren't used.
- **`override.zod.strict`**: `{ query: true, body: true, response: true }`. Unknown keys are rejected rather than silently stripped by Zod.
- **`override.zod.generateEachHttpStatus: true`**: generates one schema per documented status, such as `Login200Response` and `Login422Response`.

## Relationships
The dependency graph lists no neighbors, and this file imports only `defineConfig` from the `orval` package. It is a standalone build-time configuration.

## Notes
- Strictness is intentional. The OpenAPI fragments declare `additionalProperties: false`, and without `strict` the generated validators would be weaker than the contract. Strict `response` makes the contract test an over-serialization guard. Strict `query` means an undeclared query parameter returns 422 instead of being dropped.
- `generateEachHttpStatus` is needed so error responses (401, 422) can be checked against their declared shapes. Without it, only the success branch gets a schema.
- Generated output should be regenerated rather than edited by hand.
