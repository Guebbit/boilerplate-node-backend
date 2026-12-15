---
source: tests/integration/malformed-ids.test.ts
source_sha256: 1fbffc9c1b9f82f5ce8c51dfab0c2273a6e08a0efde7e2b294979fdf80c91d81
context_sha256: d409e113a77e7c289bfc706363988b96f6e2245dae173f1868dbd7332bd2aaeb
generated_at: 2026-12-14T13:12:43.376144+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/malformed-ids.test.ts

## Purpose
Integration test that enforces one rule for malformed ids on every route in `openapi.yaml`. An id in the URL path that isn't this backend's own must return the same 404 as an unknown id. A malformed id in a body or query must return 422 `VALIDATION_ERROR` with `details.field` naming it. The test holds no route list. It finds id sites through the shared `Id` schema, so new routes are checked on their first run. A controller that skips the check shows up as a 422 or 500 where a 404 is expected.

## Key elements
- **`MALFORMED`**: values `Id` accepts but this backend never issued (`abc`, `not-an-id`, 24 `z`s, 25 `a`s, 63 `0`s). `BAD_ID` is the first one, used for body and query sites.
- **`PATH_SITES` / `BODY_SITES` / `QUERY_SITES`**: `[label, operation, parameter-or-segments]` rows built from `listOperations()` with the `idPathParameters`, `idBodyFields` and `idQueryFields` helpers. Multipart operations are skipped for body sites.
- **`validBodyFor`**: returns one spec-valid JSON body, sampled with fast-check at a fixed seed (7).
- **`send`**: issues the request as the admin with the bearer token, `Accept-Language: en` and the operation's required headers. It returns `{ status, body }`.
- **`fillParameter`**: calls `buildUrl` with one path parameter swapped for a value. It uses a `__target__` sentinel and `encodeURIComponent`.
- **`BODY_THAT_REACHES_THE_404`**: hand-picked bodies for PUT and PATCH on notes and locale translations. A random valid body would be rejected with 422 before the entity lookup.
- **`MUST_COMPARE`**: the note and translation path rows that must compare their 404 bodies and may not be skipped.
- **`documentedStatuses` / `echoing`**: `documentedStatuses` lists the response codes the spec declares for an operation. `echoing` swaps the seeded `OBJECT_ID` for the sent value in an unknown-id body, since some error copy echoes the id.
- **Test suites**:
  - A sanity suite asserts minimum site counts (at least 38 path, 1 body, 2 query), so the sweeps can't pass while sweeping nothing.
  - The path suite checks that the operation documents 404. It then checks every malformed value gives 404 and a body equal to the unknown-id answer after `withoutInstance`. It also asserts `MUST_COMPARE` has 7 entries.
  - The body suite checks that the operation documents 422. It then sets `BAD_ID` at the field with `setPath` and expects a 422 containing `VALIDATION_ERROR` with `details: { field }`.
  - The query suite does the same, appending `?name=BAD_ID`.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the database for the suite.
- `tests/support/http.ts`: `api()` and `authenticateAs()` make the requests and sign in the caller.
- `tests/support/spec-walk.ts`: `listOperations`, `readSpec` and the `Operation` and `SchemaNode` types read the OpenAPI contract.
- `tests/support/spec-ids.ts`: finds the `Id`-typed sites (`idPathParameters`, `idBodyFields`, `idQueryFields`) and supplies `fieldName`, `setPath` and `Segment`.
- `tests/support/spec-arbitraries.ts`: `bodyArbitraryFor` produces spec-valid bodies.
- `tests/support/spec-world.ts`: `seedWorld` seeds the rows other parameters refer to. `buildUrl`, `requiredHeadersOf`, `OBJECT_ID` and `World` fill in URLs and headers.
- `tests/support/customer-routes.ts`: `roleReaching` picks the role that can reach a route (admin, or a plain user for the caller's own account routes).
- `tests/support/problem.ts`: `withoutInstance` strips the `instance` field before comparing error bodies.
- `tests/support/api.ts` is a listed neighbor, but this file's visible imports don't use it directly. The imports go through the `@tests/http` alias.

## Notes
- The caller is an admin, or a plain user on the caller's own account routes. A refusal is therefore the controller's own and not a permission gate.
- A path row whose unknown-id probe isn't 404 skips the body comparison, but the 404 status assertion on the malformed value still runs. Rows in `MUST_COMPARE` can't skip. An `expect` on `{ label, skipped }` fails them instead.
- The malformed id must be answered before the body is read. Otherwise a 422 or 409 on the body would make the unknown answer differ in status.
- Each generated row has a 60-second timeout.
- The file's header comment points to `docs/understand/request-flow.md#a-malformed-id-has-one-answer-per-position` for the rule.
