---
source: tests/contract/request-contract.test.ts
generated_at: 2026-12-19T06:27:55.512152+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/request-contract.test.ts

## Purpose
Contract-derived request tests. For every write endpoint, the file checks that the API accepts every payload its own `openapi.yaml` contract declares legal and rejects, with 422 and a `Problem` body, what the contract declares illegal. It mirrors the other `tests/contract/*` files, which compare real responses against the spec. It catches validators that are tighter or laxer than the contract. These tests add to the deterministic scenarios in each module's own `tests/factories.ts` (for example `src/modules/locales/tests/factories.ts`).

## Key elements
- **`ownedBy(module, rows)` / `idsOwnedBy(module, ids)`**: keep table rows or operation ids only when `isDeployed(module)`. A checkout without a module then names no operations it lacks.
- **`adminQuery(path)`**: builds an admin-authenticated GET helper that appends a raw query string.
- **`withRealLocale()`**: creates a locale (`givenLocale('qp')`) so `/locales/{locale}/...` routes reach query validation instead of returning 404.
- **`QUERY_FIXTURES`**: maps `"METHOD /path"` to a `request(query)` function for each list route with filters. Most use an admin caller. `GET /account/consultations` uses a `user` caller, and `GET /locales/{locale}/messages` is public.
- **`invalidQueryValues(schema)`**: returns violating values for a query schema. For an `enum` it returns a bogus value. For a `pattern` it returns the first of several garbage strings that fails the regex. For numeric bounds it returns `maximum + 1` and `minimum - 1`. It throws if nothing can violate the schema.
- **`isConstrainedQuery(schema)`**: true when the schema has an `enum`, `pattern`, `maximum` or `minimum`.
- **`QUERY_CASES`**: the (operation, param, value) cases generated from `listOperations()`.
- **`describe('invalid query parameters (contract-derived)')`**:
  - Checks that every constrained query operation has a fixture.
  - Checks that each violating value gets 422.
  - Checks that an undeclared `bogus=1` parameter gets 422.
  - Checks, as a control, that the same request without the parameter is not 422.
- **`STRICT_2XX`**: the set of write operation ids whose relinked legal body must get a 2xx, not merely "not refused". It is built with `idsOwnedBy` for modules such as account, api-keys, locales, notes and users. The write-operation walk over POST/PUT/PATCH (from `listOperations()`) is described in the comments, but its body is cut off in the excerpt I was given.

## Relationships
- `@tests/contract` is imported for its side effects.
- `tests/support/setup-test-db.ts`: `setupTestDb()` sets up the database.
- `tests/support/http.ts`: provides `api()` and `authenticateAs()` for real HTTP calls. Importing it boots the real app, which registers each enabled module's `translatables`.
- `tests/support/contract-data.ts`: provides `validPayload` and `invalidPayloads`, the contract-derived data generators.
- `tests/support/spec-walk.ts`: provides `listOperations`, `isNullable`, and the `Operation` and `SchemaNode` types.
- `tests/support/spec-world.ts`: provides `seedWorld`, `buildUrl`, `requiredHeadersOf`, `OBJECT_ID` and the `World` type.
- `tests/support/customer-routes.ts`: provides `roleReaching`.
- `tests/support/paths.ts`: provides `MODULES_ROOT` and `isDeployed`.
- `src/modules/locales/tests/factories.ts`: provides `givenLocale`.
- `src/modules/users/tests/factories.ts`: provides `PLAIN_PASSWORD`.
- `tests/support/api.ts` and `tests/support/contract.ts` are graph neighbors. `@tests/contract` may resolve to the latter, but that is not confirmed in the visible content.

## Notes
- The header comment lists four drift mechanisms and the right fix for each:
  - A spec format that doesn't describe the field. For example, `imageUrl` uses `format: uri-reference`. Fix the spec, not the validator.
  - `.extend()` on a generated schema replaces a field and drops its constraints. Hand schemas should add refinements and never replace a field.
  - Coercion before validation hides a wrong type. It runs only for `multipart/form-data`.
  - Validating a `.pick()` subset lets an unchecked field reach Mongoose as a CastError (500 instead of 422). Controllers should parse the whole generated body.
- Query-side coverage depends on a hand-maintained `QUERY_FIXTURES` entry for each constrained list route. A test fails if one is missing.
- The "undeclared parameter" suite only runs for fixture keys that exist in the deployed spec (`OPERATION_KEYS`).
- Numeric bounds are checked against the real routes because the bound is our own `.max()` in each list controller's schema.
- See `docs/understand/request-input.md#the-rules-behind-the-table`.
