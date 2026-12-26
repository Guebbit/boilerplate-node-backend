---
source: orval.config.ts
source_sha256: e52730e5f9646ea3c653717aef2d987f949e738a2e4a61abe8003a391efa7afd
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:18:39.265121+00:00
model: claude-code:claude-sonnet-5-5
---

# orval.config.ts

## Purpose

Orval configuration that generates typed models and Zod validators from `openapi.yaml`. The project only consumes generated TypeScript types and Zod schemas, with no in-repo HTTP client. Because of that, `zod` is the only client generated, and a single config block covers both models and validators.

## Key elements

- **Default export (`defineConfig`)**: contains one config entry, `zodSchemas`.
- **`input`**: `./openapi.yaml`.
- **`output.mode`**: `'single'`, so all validators go in one file.
- **`output.target`**: the generated Zod validators file under `./api.generated/`.
- **`output.schemas`**: `./api.generated/models`, the raw model interfaces (the comments refer to these as `@api/models`).
- **`output.client`**: `'zod'`, which generates schemas and types only, with no operation-calling functions.
- **`override.zod.strict`**: `{ query: true, body: true, response: true }`.
- **`override.zod.generateEachHttpStatus`**: `true`.

## Relationships

No graph neighbors. The file is read by the Orval CLI, which reads `openapi.yaml` and writes the generated output under `api.generated/`.

## Notes

- **`strict` matters because Zod strips unknown keys by default.** The OpenAPI fragments declare `additionalProperties: false`, but without `strict` the generated `zod.object` would silently drop unknown keys instead of rejecting them. The comments say strict `response` makes the contract judge an over-serialization guard. Strict `query` makes an undeclared query parameter return 422 instead of being ignored.
- **`generateEachHttpStatus` emits one schema per documented status**, such as `Login200Response` and `Login422Response`. Without it, only the success branch gets a schema, and the contract and fuzz tests need schemas for error responses (401, 422) too.
- **Other clients are deliberately unused.** Inline comments list the alternatives (`fetch`, `axios`, the query libraries, `hono`, `mcp`) and say why each is not used. `hono` needs the Hono framework, and the comments say the project uses Express.
- **The `api.generated/` output is generated.** Change `openapi.yaml` or this config and regenerate, rather than editing it by hand.
