---
source: tests/contract/request-contract.test.ts
source_sha256: deaa43fb8dff1e3a71a605ebae52df634b4db1b1ae1472d4a11662b8f51d9d58
context_sha256: dab861e7cbfe500de1d88bc17472fbb921f225eb6be9df0db5a051f7237efc9d
generated_at: 2026-12-14T08:24:40.845734+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/request-contract.test.ts

## Purpose
Contract-derived request tests for write endpoints. It checks that the API accepts every payload its own OpenAPI contract declares legal (2xx, so no validator is stricter than the contract) and rejects what the contract declares illegal (422 with a `Problem` body, so none is laxer). It is the request-side mirror of the other `tests/contract/*` files, which compare real responses to `openapi.yaml`. The operations are walked from the spec, so a newly added write endpoint is covered automatically.

## Key elements
- **`idsOwnedBy(module, operationIds)`**: keeps operation ids only when the module is deployed (`isDeployed`), so a checkout without a module names no operation it lacks.
- **`adminQuery(path)`**: builds an admin-authenticated GET sender that appends a raw query string.
- **`QueryFixture` / `QUERY_FIXTURES`**: maps operation keys (`"GET /notes"`) to a function that sends a real request with a given query string.
- **`invalidQueryValues(schema)`**: returns violating values for a query parameter schema:
  - for an `enum`, a fixed bad string;
  - for a `pattern`, the first of several garbage candidates the regex refuses;
  - otherwise `maximum + 1` and `minimum - 1`.
  - It throws if nothing can violate the schema.
- **`isConstrainedQuery(schema)`**: true when a schema has an enum, pattern, maximum or minimum.
- **`QUERY_CASES`**: every (operation, parameter, violating value) combination derived from `listOperations()`.
- **`describe('invalid query parameters (contract-derived)')`**: three checks:
  - every operation with a constrained query parameter has a fixture;
  - each violating value gets a 422;
  - for each fixture whose operation exists in the deployed spec, an undeclared parameter (`bogus=1`) gets a 422, while the same request with no query is not a 422. That control ensures the 422 comes from the parameter and not from a route that refuses everything.
- **`STRICT_2XX`**: operation ids (the notes ones: `createNote`, `replaceNoteById`, `searchNotes`, `updateNoteById`) whose legal body must return a 2xx, not merely a non-validation response.
- **`WRITE_OPERATIONS`**: every POST/PUT/PATCH operation with a JSON body schema.
- **`zodBodyName` / `zodBodyOf`**: map an operation id to its orval-generated Zod body export (`createUser` → `CreateUserBody`) and look it up in the generated Zod schemas module.
- **`labelOf`**: formats `"METHOD /path"` labels.
- **`RECORD_BODIES`, `NEEDS_STATE_OR_SIGNATURE`, `FIELD_OVERRIDES`** (`FieldOverride` type): registries that are all empty in this checkout. They cover record-typed bodies, operations refused for reasons the body cannot carry, and per-operation fields to relink to real seeded values (ids, password confirmations, permissions). Overrides skip the field under test.
- **`legalBody(operation)`**: builds a legal body from the generated Zod schema via `validPayload`. It throws if no Zod body exists.
- **`contentTypesOf(operation)`**: returns `application/json`, plus `application/merge-patch+json` when the operation declares a merge-patch schema.
- **`sendWrite(operation, body, contentType, skipField)`**: sends a write to the operation against a seeded world. The visible source ends mid-signature.

## Relationships
- `tests/support/contract-data.ts`: provides `validPayload` and `invalidPayloads` (the latter is imported but not used in the visible part).
- `tests/support/spec-walk.ts`: provides `listOperations`, `Operation` and `SchemaNode`, which drive all the generated cases.
- `tests/support/spec-world.ts`: provides `seedWorld`, `buildUrl`, `requiredHeadersOf` and `World`, used to make paths resolve to real rows and to set headers.
- `tests/support/http.ts`: provides `api()` (supertest against the real app) and `authenticateAs`. Importing it boots the app and registers the enabled modules' translatables.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module top level to prepare the test database.
- `tests/support/paths.ts`: provides `MODULES_ROOT` and `isDeployed`.
- `tests/support/contract.ts`: imported for its side effects via `@tests/contract`.

## Notes
- The header comment names four causes of contract drift and the right fix for each:
  - a spec format that doesn't describe the field (fix the spec, not the validator);
  - `.extend()` on a generated schema replacing a field and dropping its constraints;
  - coercion before validation hiding a wrong type (applies only to `multipart/form-data`);
  - validating a `.pick()` subset, which lets a CastError reach Mongoose as a 500.
- These tests are additive to the module `factories.ts` files (e.g. `src/modules/notes/factories.ts`), which keep the deterministic scenarios.
- A new constrained query parameter fails the fixture-census test until it is added to `QUERY_FIXTURES`.
- The empty `RECORD_BODIES`, `NEEDS_STATE_OR_SIGNATURE` and `FIELD_OVERRIDES` are described as "the empty tier", so the file expects them to be filled in by deployments with more modules.
