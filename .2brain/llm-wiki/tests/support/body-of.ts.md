---
source: tests/support/body-of.ts
source_sha256: 59b19673fe99c84ba7bd68cf08685626e4d61f8973baa887ccf0a720a750c1ff
context_sha256: cccb1dc2870576e61f6f9876c97bc86134995bbe8129831aba21401f20265440
generated_at: 2026-12-14T13:23:14.184045+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/body-of.ts

## Purpose
Provides `bodyOf`, a test helper that turns a journey step's HTTP response into a typed body. It asserts the response status, parses the body with the matching zod schema from the API spec, and returns the result typed from that schema. A journey that reads a field the contract doesn't declare therefore fails to compile.

## Key elements
- `bodyOf(response, schema)`: takes a supertest-like `{ status, body }` and a per-status response schema such as `Login200Response`. It returns `zod.infer<TSchema>`.
  - It throws if the schema isn't a recognized per-status response schema.
  - It throws if `response.status` differs from the status the schema stands for. The message includes the expected and actual status and the JSON body.
  - It throws if `schema.parse` rejects the body.
- `STATUS_BY_SCHEMA` (module-private): a `Map` from each schema object exported by `@api/schemas.zod` to its status. The status is read from the export name with the regex `/(\d{3})Response$/`, so `Login200Response` maps to 200. Exports that don't match are skipped.

## Relationships
- `tests/unit/support/body-of.test.ts` is the unit test for it.
- These tests use it to read responses:
  - `a-published-note-reaches-its-receiver.test.ts`
  - `an-accounts-whole-security-life.test.ts`
  - `social-login-with-a-second-factor.test.ts`
  - `webhook-read-rule.test.ts`
- `tests/support/altcha.ts` is a graph neighbor. The file content doesn't show any direct interaction with it.

## Notes
- The status comes only from the schema's export name. The generator must keep naming schemas `<Name><status>Response`, and a schema that doesn't follow that pattern is rejected.
- The lookup is by schema object identity. A wrapped or derived schema (for example `.extend()` or `.optional()`) isn't in the map and throws.
- The status map is built from the generated `@api/schemas.zod` module, which is an external import rather than a neighbor in the graph.
