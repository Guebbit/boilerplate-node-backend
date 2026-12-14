---
source: orval.config.ts
generated_at: 2026-12-14T07:01:38.988225+00:00
model: claude-code:claude-sonnet-5-5
---

# orval.config.ts

## Purpose
Orval configuration that generates typed models and Zod validators from `openapi.yaml`. The project only consumes generated TS types and Zod schemas, with no in-repo HTTP client. The `zod` client is therefore the only one generated, and a single config block covers both needs.

## Key elements
- **Default export (`defineConfig`)**: contains one config entry, `zodSchemas`.
- **`input`**: `./openapi.yaml`.
- **`output.mode: 'single'`**: puts all Zod output in one file.
- **`output.target`**: `./api.generated/schemas.zod.ts`, the path where Orval writes the Zod validators.
- **`output.schemas`**: `./api.generated/models`, the raw TS model interfaces. Orval produces these regardless of the client choice.
- **`output.client: 'zod'`**: generates schemas and types only, with no operation-calling functions. The inline comments list the other options (fetch, axios, react-query, hono, mcp, etc.) and say why each doesn't apply.
- **`override.zod.strict`**: `{ query: true, body: true, response: true }`.
- **`override.zod.generateEachHttpStatus: true`**: generates one schema per documented status code (e.g. `Login200Response`, `Login422Response`).

## Relationships
No graph neighbors. This file has no tracked dependencies on other files in the graph. It only references `openapi.yaml` as its input and writes generated output under `api.generated/`.

## Notes
- **Why `strict` matters:** every fragment in the spec declares `additionalProperties: false`. Without `strict`, Zod's plain `object` silently strips unknown keys instead of rejecting them, so the validators would be weaker than the contract.
  - `response: true` lets the contract test judge over-serialization.
  - `query: true` means an undeclared query parameter (a typo or stale name) gets a 422. Otherwise it would be dropped and the caller might read the unfiltered results as filtered.
- **Why `generateEachHttpStatus` matters:** without it, only the success branch gets a schema. The contract and fuzz tests also need to check error responses, such as a 401 or 422, against their declared shapes.
- The generated output lives under `api.generated/` and is produced by Orval from `openapi.yaml`.
