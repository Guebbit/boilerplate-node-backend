---
source: tests/contract/request-contract.test.ts
source_sha256: ca2ca2a3775a616ba5891deb5112013b7a610fe2e807c36dcc77d3f3554d79c1
context_sha256: d4c403a554b9e30ff76752d292105890864b5f3bb58db3c09434c75367958267
generated_at: 2026-12-25T00:42:02.159762+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/request-contract.test.ts

## Purpose
Contract-derived request tests. For every write endpoint in `openapi.yaml`, they check that the API accepts every payload its contract declares legal (`validPayload()`, expects 2xx) and rejects what it declares illegal (`invalidPayloads()`, expects 422 with a `Problem` body). This is the request-side mirror of the other `tests/contract/*` files, which compare real responses against the spec. The file's header names four causes of drift: a spec format that doesn't describe the field, `.extend()` replacing a generated field, coercion hiding a wrong type, and subset validation letting a CastError reach Mongoose as a 500.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `ownedBy(module, rows)` and `idsOwnedBy(module, ids)`: keep table rows or operation ids only when `isDeployed(module)`. A checkout without a module then names no operation it lacks.
- `QueryFixture` and `QUERY_FIXTURES`: map an `"METHOD /path"` key to a `request(query)` function. Each function sends a real HTTP request with the given query string appended. They cover list routes such as `/audit`, `/users`, `/notes`, `/api-keys`, `/webhooks/*`, `/personal-tokens` and the `/locales/{locale}/...` routes.
- `adminQuery(path)`: builds an admin-authenticated GET fixture.
- `withRealLocale()`: creates a locale (`'qp'`) so locale routes reach query validation instead of returning 404.
- `invalidQueryValues(schema)`: returns violating values for a query-parameter schema.
  - An `enum` gives a fixed bad string.
  - A `pattern` gives the first candidate that fails the regex.
  - Numeric bounds give `maximum + 1` and `minimum - 1`.
  - It throws if no violating value can be found.
- `isConstrainedQuery(schema)`: true if the schema has an `enum`, `pattern`, `maximum` or `minimum`.
- `QUERY_CASES`: every (operation, parameter, violating value) built from `listOperations()`.
- `describe('invalid query parameters (contract-derived)')`:
  - Checks that every constrained operation has a fixture.
  - Checks that each case returns 422.
  - For each fixture whose operation exists (`OPERATION_KEYS`), checks that an undeclared `bogus=1` gives 422 and that the same request without it is not 422.
- `STRICT_2XX`: the set of write operation ids whose relinked legal body must get a 2xx, not just avoid a validation refusal. It is built with `idsOwnedBy` (account, api-keys, locales, and so on). The content shown ends partway through this set. The write-operation sweep it belongs to is introduced by a comment saying it walks POST/PUT/PATCH from `listOperations()`, with `FIELD_OVERRIDES` relinking bodies.

## Relationships
- `@tests/contract` is imported for its side effects.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/http.ts`: provides `api` and `authenticateAs`. The comment notes that importing it boots the real app, which registers every enabled module's `translatables`.
- `tests/support/customer-routes.ts`: provides `roleReaching`.
- `tests/support/contract-data.ts`: provides `validPayload` and `invalidPayloads`.
- `tests/support/spec-walk.ts`: provides `isNullable`, `listOperations`, and the `Operation` and `SchemaNode` types.
- `tests/support/spec-world.ts`: provides `seedWorld`, `buildUrl`, `requiredHeadersOf`, `OBJECT_ID` and the `World` type.
- `tests/support/paths.ts`: provides `MODULES_ROOT` and `isDeployed`.
- `src/modules/users/tests/factories.ts`: provides `PLAIN_PASSWORD`.
- `src/modules/locales/tests/factories.ts`: provides `givenLocale`.

## Notes
- The tests add to each module's own `tests/factories.ts` (for example `src/modules/users/tests/factories.ts`), which keep the deterministic scenarios. They don't replace them.
- Adding a constrained query parameter to the spec without a matching `QUERY_FIXTURES` entry fails the "has a fixture" test.
- Fixtures differ in who calls. `/account/consultations` authenticates as `user`, `/locales/{locale}/messages` is public, and the rest use `admin`.
- The query sweep's bounds come from each list controller's own `.max()`. The file notes that only a walk over the real routes can detect a bound that was never wired up.
- The header says to correct the spec, not the validator, when `format: uri` would conflict with `imageUrl` holding a relative path. The shared `ImageUrl` therefore uses `format: uri-reference`.
- Several imports (`ZodType`, `fs`, `path`, `randomUUID`, `roleReaching`, and others) are used by parts of the file not shown here.
