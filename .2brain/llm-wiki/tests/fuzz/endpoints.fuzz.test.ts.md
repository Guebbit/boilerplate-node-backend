---
source: tests/fuzz/endpoints.fuzz.test.ts
source_sha256: 1444de92482b53d6bcd510df4fa8ffe61f0a2ff3d440f4fe8de3879b89799c2c
context_sha256: 4a5a444c005f12beb8b064e6cd24e30f034e65402def9054bd4e2919d6b73ff0
generated_at: 2026-12-14T08:35:00.067251+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/endpoints.fuzz.test.ts

## Purpose
Spec-driven fuzz test (L5). It walks every operation in `openapi.yaml` and sends spec-valid but hostile requests to the real app. Each response must be non-5xx and must match the spec contract, status code included. Because operations are discovered from the spec, a new route is covered on the next run with no test changes.

## Key elements
- **`SEED`**: Read from `RANDOM_DATA_SEED`, or rolled randomly per run. It is always logged via `console.log` so a failure can be reproduced.
- **`OPERATIONS` / `FUZZABLE`**: `listOperations()` returns all operations. `FUZZABLE` drops the multipart ones, whose file half is not covered.
- **`describe('the spec walk itself')`**: Guards against a vacuous green run. It checks that more than 10 operations are found, that `unsupportedKeywords()` and `ungeneratablePatterns()` are empty, and that the skipped multipart count is greater than 0 and under a quarter of all operations.
- **`fuzzAs(...)`**: Builds one `fc.asyncProperty` per operation and caller.
  - It draws a body and a query string, using the real ids from `World`.
  - It sends the request through supertest with `Accept-Language: en`, the required headers, and an optional bearer token.
  - It passes the response to a `check` callback.
  - It runs `fc.assert` with `SEED`, `numRuns` and `endOnFailure`.
- **`BodyVariant`, `jsonBody`, `mergePatchBody`**: Choose which declared request body to send. The merge-patch variant sets `application/merge-patch+json`.
- **`neverCrashesOffContract`**: Asserts `status < 500`, then calls `assertResponseMatchesContract`.
- **`describe.each(FUZZABLE)`**: Runs two cases per operation.
  - As admin, with `FUZZ_RUNS_PER_OPERATION` runs.
  - With no credentials, with `REFUSED_CALLER_RUNS` (about a quarter of the admin runs, minimum 1). Operations with `requiresAuth` must answer 401.
- **`MERGE_PATCH_FUZZABLE` suite**: Operations with a `mergePatchSchema` are fuzzed as admin with the merge-patch content type. A guard test checks that there are some and that all are PATCH.

## Relationships
- `@tests/spec-walk`: Supplies `listOperations`, `unsupportedKeywords`, `ungeneratablePatterns`, and the `Operation` and `SchemaNode` types.
- `@tests/spec-arbitraries`: Supplies `bodyArbitraryFor` and `queryArbitraryFor`.
- `@tests/spec-world`: Supplies `seedWorld`, `buildUrl`, `requiredHeadersOf` and the `World` type, so path params and id fields name real rows.
- `@tests/response-contract`: Supplies `assertResponseMatchesContract`, called directly inside the property so fast-check can shrink a failing input.
- `@tests/http`: Supplies `api` and `authenticateAs('admin')`.
- `@tests/setup-test-db`: `setupTestDb()` prepares the database.
- `@tests/knobs`: Supplies `FUZZ_RUNS_PER_OPERATION`, which sets the run count.
- `@tests/file-sandbox`: `emptyFileSandbox` runs after each case, because teardown fails the run on any file a test caused.
- `@infrastructure/runtime/readiness`: `markServerListening()` is called once so `GET /readyz` does not return 503 under `NODE_ENV=test`.
- `scripts/docs/generate-role-matrix.ts`: Listed as a graph neighbor, but this file shows no direct interaction with it.

## Notes
- The file deliberately avoids `@tests/contract`. Its automatic `afterEach` would judge the same responses a second time and would block shrinking.
- The multipart note-cover operation has no JSON variant. The urlencoded sweep therefore has nothing to send for it.
- Binary responses such as the invoice PDF need no special case, because orval emits `zod.unknown()` for them.
- Default runs are small, as set by `TEST_FUZZ_RUNS`. A larger run happens nightly in a fuzz workflow (`fuzz.yml`, per the file header).
- Per the file header, a failure is usually real.
