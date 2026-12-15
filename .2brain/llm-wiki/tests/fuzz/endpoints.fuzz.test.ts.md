---
source: tests/fuzz/endpoints.fuzz.test.ts
source_sha256: bbaff8ff6b22f891421a4d09e6dde958bc836f37eba4e8afe2d755924468d51a
context_sha256: 683e84296658e2000bb0eef5f006545bfda0869910e213eafed3677a322b8b4c
generated_at: 2026-12-14T13:04:43.792046+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/endpoints.fuzz.test.ts

## Purpose
Spec-driven fuzz suite (L5). It walks every operation declared in `openapi.yaml` and sends spec-valid but hostile requests to the real app. Each response must be non-5xx and must match the spec, status included. Because operations come from `listOperations()`, a new route is covered on the next run with no test changes. It is built on `fast-check`, supertest and the repo's own response-contract checker, not an external tool such as `schemathesis`.

## Key elements
- **`SEED`**: Read from `RANDOM_DATA_SEED`, or rolled randomly, and always logged with `console.log` so a failure can be reproduced. It is deliberately not pinned.
- **`OPERATIONS` / `FUZZABLE`**: All spec operations, and the subset that is not multipart. Multipart operations are skipped here (file upload is covered by `tests/integration/upload-security.test.ts`).
- **`REFUSED_CALLER_RUNS`**: A quarter of `FUZZ_RUNS_PER_OPERATION`, with a minimum of 1. It is used for the unauthenticated runs.
- **`Draw`, `BodyVariant`, `jsonBody`, `mergePatchBody`**: A drawn `[body, query]` pair, and the choice of which declared request body to send. `mergePatchBody` uses `application/merge-patch+json`.
- **`fuzzAs(operation, bearer, world, runs, check, variant)`**: The core driver. It builds the URL with `buildUrl`, draws a body and query via `bodyArbitraryFor` and `queryArbitraryFor` (seeded with the real row ids), and sets `Accept-Language: en` plus the required headers. It adds `Authorization` if a bearer is given and sets the content type if the variant has one. It runs `check` on each response inside `fc.assert(fc.asyncProperty(...))`, so mismatches shrink.
- **`neverCrashesOffContract`**: The shared assertion. The status must be below 500, and `assertResponseMatchesContract` must pass.
- **`describe('the spec walk itself')`**: Guards against a silently empty or weak walk:
  - more than 40 operations were found;
  - `unsupportedKeywords()` is empty;
  - `ungeneratablePatterns()` is empty;
  - the skipped multipart count is greater than 0 and less than a quarter of all operations.
- **`describe.each(FUZZABLE)`**: One case set per operation, with three tests:
  - as an admin;
  - as a plain customer;
  - with no credentials, which must return 401 when `operation.requiresAuth`.
  Each test has a 120 s timeout.
- **`MERGE_PATCH_FUZZABLE`**: Operations that declare `mergePatchSchema`. A `describe('the merge-patch operations')` block fuzzes these as a separate body-parser path, where `null` means "clear". Its first test checks the list is non-empty.
- **A second `describe.each`** (described in the header comment): It sends the same arbitrary as `application/x-www-form-urlencoded`, which no operation declares. The 415 guard must refuse it before a controller sees a field.

## Relationships
- `tests/support/http.ts`: provides `api` and `authenticateAs` (admin and user). It also sets `NODE_ENV=test`, so the real boot never runs.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the database.
- `tests/support/spec-walk.ts`: provides `listOperations`, `unsupportedKeywords`, `ungeneratablePatterns` and the `Operation` / `SchemaNode` types.
- `tests/support/spec-arbitraries.ts`: provides `bodyArbitraryFor` and `queryArbitraryFor`.
- `tests/support/spec-world.ts`: provides `seedWorld`, `buildUrl`, `requiredHeadersOf` and `World`. Together these create real rows so path, body and query ids resolve past a 404.
- `tests/support/response-contract.ts`: `assertResponseMatchesContract` is called directly inside the property, not through `@tests/contract`, whose automatic `afterEach` would judge the same responses a second time.
- `tests/support/knobs.ts`: `FUZZ_RUNS_PER_OPERATION` (set by `TEST_FUZZ_RUNS`).
- `src/infrastructure/runtime/readiness.ts`: `markServerListening()` is called once so `GET /readyz` returns 200 instead of 503.
- `src/modules/account/services/export.ts`: `settleInlineExports()` waits for background export builds started by fuzzed `POST /account/export`.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` is chained after `settleInlineExports` in a global `afterEach`, because teardown fails the run on leftover files.
- `tests/support/api.ts`: listed as a graph neighbor, but the visible part of the file doesn't use it directly.

## Notes
- The header comments say the file runs in `npm run test` with a small default `TEST_FUZZ_RUNS`, and nightly with a larger value in a `fuzz.yml` workflow. They also say a failure is usually real.
- Reproduce a failure with `RANDOM_DATA_SEED=<seed>`. The same variable is used by `tests/support/contract-data.ts` and the paired frontend's `test:e2e:random`.
- Multipart operations also declare a JSON variant. `readInput` coerces string booleans and arrays only for real multipart, which is why the form-urlencoded check exists.
- If a schema keyword or a lookaround `pattern` can't be generated, the endpoint would 422 every request while the suite stayed green. The tripwire tests exist to catch this. For patterns, register a sample in `tests/support/pattern-samples.ts`.
- Related docs: `docs/understand/request-input.md` and `docs/understand/write-methods.md`.
