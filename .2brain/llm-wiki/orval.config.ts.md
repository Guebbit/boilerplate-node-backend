---
source: orval.config.ts
generated_at: 2026-12-19T04:23:42.478990+00:00
model: claude-code:claude-sonnet-5-5
---

# orval.config.ts

## Purpose
Orval configuration that generates TypeScript model types and Zod validators from `openapi.yaml`. The project only consumes generated types and Zod schemas, with no in-repo HTTP client, so a single `zod` client block covers both needs.

## Key elements
- **Default export (`defineConfig`)**: contains one config entry, `zodSchemas`.
- **`input`**: `./openapi.yaml`.
- **`output.mode: 'single'`**: all generated Zod code goes in one file.
- **`output.target`**: `./api.generated/schemas.zod.ts` (Zod validators, generated output).
- **`output.schemas`**: `./api.generated/models` (raw TS model interfaces, emitted regardless of client choice).
- **`output.client: 'zod'`**: generates schemas and types only, with no call functions. The comments explain why the other clients (fetch, axios, react-query, hono, mcp, etc.) are not used.
- **`override.zod.strict`**: `{ query: true, body: true, response: true }`.
  - Without it, Zod's plain `zod.object` silently strips unknown keys instead of rejecting them. That would make the validators weaker than the contract's `additionalProperties: false`.
  - Strict `response` makes the contract judge an over-serialization guard.
  - Strict `query` makes an undeclared query parameter return 422 instead of being dropped.
- **`override.zod.generateEachHttpStatus: true`**: emits one schema per documented status (e.g. `Login200Response`, `Login422Response`) instead of one per operation.

## Relationships
The dependency graph lists no neighbors, so this file has no tracked interactions with other files. It is a standalone configuration file.

## Notes
- Generated output lives under `api.generated/`. Change this config and the OpenAPI spec, not the generated files.
- The inline comments list the alternative `mode` and `client` options and why each was rejected. `hono` requires Hono, and this backend uses Express.
