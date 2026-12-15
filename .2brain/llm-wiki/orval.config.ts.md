---
source: orval.config.ts
generated_at: 2026-12-14T09:49:02.067732+00:00
model: claude-code:claude-sonnet-5-5
---

# orval.config.ts

## Purpose
Orval configuration that generates TypeScript models and Zod validators from an OpenAPI spec (`./openapi.yaml`). The project only consumes generated types and validators, not an HTTP client, so `zod` is the only client generated.

## Key elements
- **Default export (`defineConfig`)**: defines a single target named `zodSchemas`.
- **`input`**: `./openapi.yaml`.
- **`output.mode: 'single'`**: puts all generated operation code in one file.
- **`output.target`**: `./api.generated/schemas.zod.ts`, the output path for the generated Zod validators (referred to in comments as `@api/schemas.zod`).
- **`output.schemas`**: `./api.generated/models`, the output directory for the raw TS model interfaces (referred to in comments as `@api/models`). These are produced whichever client is chosen.
- **`output.client: 'zod'`**: generates schemas and types only, with no call functions.
- **`override.zod.strict`**: `{ query: true, body: true, response: true }`.
  - Without strict mode, Zod silently strips unknown keys instead of rejecting them.
  - Strict `response` makes the contract judge an over-serialization guard.
  - Strict `query` makes an undeclared query parameter (a typo or a stale name) answer 422 instead of being dropped.
- **`override.zod.generateEachHttpStatus: true`**: emits one schema per documented status (e.g. `Login200Response`, `Login422Response`). This lets error responses be validated against their declared shapes too.

## Relationships
No graph neighbors; the file does not import anything besides `defineConfig` from the `orval` package.

## Notes
- The generated files are written to `./api.generated/`, so regenerate them rather than editing them by hand.
- The comments say every OpenAPI fragment already declares `additionalProperties: false`, and the strict settings keep the validators as tight as that contract.
- Other clients (`fetch`, `axios`, `react-query`, `hono`, `mcp`, etc.) are deliberately not used, because nothing in the repo would consume them. `hono` would also require the Hono framework rather than Express.
