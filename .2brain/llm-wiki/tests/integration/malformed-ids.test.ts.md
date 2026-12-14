---
source: tests/integration/malformed-ids.test.ts
source_sha256: df9de17d90bf999188bbc4cd6bccc0a40571d52dca32e10fbee3fece60948233
context_sha256: 9270c394a8797dcff71c4ede524edfa6bed092e3998a434d93904e6a81af5429
generated_at: 2026-12-14T08:39:10.137292+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/malformed-ids.test.ts

## Purpose
Integration test enforcing that a malformed id has one answer per position on every route in `openapi.yaml`. An id in the URL path that this backend did not issue must return the same 404 as an unknown id. Ids in bodies or queries should be 422 `VALIDATION_ERROR`, but the "empty tier" has no such sites, so only path sites are swept here. No routes are hard-coded: sites are derived from the spec through the shared `Id` schema, so a new route is held to the rule on its first run.

## Key elements
- `MALFORMED` — values the `Id` schema accepts but this backend never issued (`abc`, `not-an-id`, 24 `z`s, 25 `a`s, 63 `0`s).
- `OPERATIONS`, `PATH_OPERATIONS`, `PATH_SITES` — all spec operations, those with an id path parameter, and one `[label, operation, parameter]` row per (operation, id parameter).
- `validBodyFor(schema)` — one deterministic (seed 7) spec-valid JSON body via fast-check, or `undefined`.
- `send(operation, url, bearer, body)` — issues the request as admin with `Accept-Language: en` and required headers; returns `{status, body}`.
- `fillParameter(operation, world, parameter, value)` — runs `buildUrl` with the target parameter swapped for a sentinel, then substitutes the URL-encoded value.
- `BODY_THAT_REACHES_THE_404` — overrides bodies for `put /notes/{id}` and `patch /notes/{id}`, whose random valid bodies would be refused with 422 before the lookup.
- `MUST_COMPARE` — labels of the `/notes/{id} {id}` rows, which must not skip the body comparison.
- `documentedStatuses(operation)` — response codes the spec lists for an operation.
- `echoing(body, value)` — rewrites the unknown-id body, replacing `OBJECT_ID` with the malformed value, to allow echoed ids.
- Tests:
  - A floor check that at least 8 path sites are found.
  - Per site: the spec documents a `404`; each malformed value returns 404 with a body equal to the unknown-id body (compared via `withoutInstance`).
  - `MUST_COMPARE` has length 4.

## Relationships
- `tests/support/http.ts` — `api()` and `authenticateAs('admin')` supply the request client and bearer.
- `tests/support/setup-test-db.ts` — `setupTestDb()` is called at module top.
- `tests/support/spec-walk.ts` — `listOperations`, `readSpec`, and the `Operation` and `SchemaNode` types.
- `tests/support/spec-ids.ts` — `idPathParameters` finds the id path parameters.
- `tests/support/spec-arbitraries.ts` — `bodyArbitraryFor` builds the body generator.
- `tests/support/spec-world.ts` — `seedWorld`, `buildUrl`, `requiredHeadersOf`, `OBJECT_ID` and the `World` type, used to seed rows and build URLs.
- `tests/support/problem.ts` — `withoutInstance` strips the `instance` field before body comparison.

## Notes
- The caller is the admin key holder, so any refusal is the controller's own, never a permission gate.
- The unknown-id probe is sent first; if it is not a 404 (body refused earlier), the body comparison is skipped but the 404 status assertion still runs. `MUST_COMPARE` rows fail instead of skipping.
- A route whose controller forgot the id check would answer 422 or 500 instead of 404.
- Each path-site test has a 60s timeout.
