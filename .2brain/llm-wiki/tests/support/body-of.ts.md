---
source: tests/support/body-of.ts
source_sha256: 59b19673fe99c84ba7bd68cf08685626e4d61f8973baa887ccf0a720a750c1ff
context_sha256: fc13e473ced712f530c65251d687488db942e8045cf51f4e60881c40ed9033bd
generated_at: 2026-12-14T08:45:24.936764+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/body-of.ts

## Purpose
Provides `bodyOf(res, Schema)`, a test helper for journey steps. It asserts that a response has the status implied by a per-status response schema, parses the body with that schema, and returns it typed from the schema. A journey that reads a field the contract does not declare therefore fails to compile.

## Key elements
- `bodyOf(response, schema)`: takes a `{ status, body }` response (supertest-shaped) and a per-status response schema from `@api/schemas.zod`. It returns `zod.infer<TSchema>`. It throws an `Error` when the schema is not a per-status response schema, when the status differs, or when `schema.parse` rejects the body.
- `STATUS_BY_SCHEMA` (module-private): a `Map` from each exported schema object in `@api/schemas.zod` to its status. The status is read from the export name with the regex `/(\d{3})Response$/`, so `Login200Response` maps to 200. Exports that don't match are skipped.

## Relationships
- `tests/unit/support/body-of.test.ts` is its unit test.

## Notes
- The status comes only from the schema's export name, which relies on the generator naming each schema after its status.
- Passing a schema that isn't a per-status response schema throws: `bodyOf takes a per-status response schema, such as Login200Response`.
- The status-mismatch error includes the expected status, the actual status and the JSON-stringified body.
