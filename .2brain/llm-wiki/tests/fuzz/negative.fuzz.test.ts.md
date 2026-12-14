---
source: tests/fuzz/negative.fuzz.test.ts
source_sha256: 1ea10aba94641b2903992d657c53ecd08887cde0d284b9620b218a2509c11433
context_sha256: f84a08b8488b8b215c99929efdb45268e20004e46f6276d6ac03b2e89f182a24
generated_at: 2026-12-14T08:35:17.727141+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/negative.fuzz.test.ts

## Purpose
Negative fuzz test for the HTTP API. For every spec operation with a path or query parameter, it replaces one parameter at a time with a spec-invalid or hostile value. It asserts the app never answers 5xx. It also asserts a 4xx where the parameter's schema is closed (enum, number, boolean, contract id). It complements the valid-value fuzzer (`endpoints.fuzz.test.ts`) and the 422 body sweeps.

## Key elements
- `SEED`: read from `RANDOM_DATA_SEED`, otherwise random. It is printed to the console so a failing run can be reproduced.
- `NEVER_LEGAL`: values no closed schema accepts (NUL byte, SQL and Mongo-style injection, path traversal, script tag, emoji, bidi-override text, a 5000-char string).
- `EDGE_VALUES`: loose-schema values (empty string, `-1`, `1e999`, `NaN`, `null`, and others). These may be accepted or refused, but must not cause a 5xx.
- `Target`: a `{ kind: 'path' | 'query', name, closed }` record describing one parameter to attack.
- `isClosed(node)`: true for a contract id, an enum, or an integer, number or boolean type.
- `targetsOf(operation)`: builds the `Target` list from an operation's path and query parameters.
- `ATTACKABLE`: non-multipart operations from `listOperations()` that have at least one target.
- `attackedUrl(...)`: builds the request URL. A query target is appended as `?name=value`. A path target has its URL-encoded value substituted into the matching segment.
- `describe('negative fuzzing')`: a sanity test that the walk found more than 5 operations, including at least one closed target. This stops the file passing by testing nothing.
- `describe.each(ATTACKABLE)`: per operation, it authenticates as admin and seeds a world. It then runs a `fast-check` async property over (target, value). The request carries a sampled body when the operation has a body schema. Assertions:
  - status < 500;
  - the response matches the contract;
  - status ≥ 400 when the target is closed and the value is in `NEVER_LEGAL`.
- `describe('query-string shapes no schema describes')`: sends odd query strings to every GET operation that has query parameters. Examples are `a[$ne]=1`, repeated keys, a bare `%` and a bad percent escape. It asserts no 5xx.

## Relationships
- `tests/support/spec-walk.ts`: supplies `listOperations`, `Operation` and `SchemaNode`.
- `tests/support/spec-world.ts`: supplies `seedWorld`, `buildUrl` and `requiredHeadersOf`, which build valid URLs and headers.
- `tests/support/spec-arbitraries.ts`: supplies `bodyArbitraryFor`, which produces request bodies.
- `tests/support/spec-ids.ts`: supplies `isContractId`, used to decide whether a schema is closed.
- `tests/support/http.ts`: supplies `api` and `authenticateAs`.
- `tests/support/response-contract.ts`: supplies `assertResponseMatchesContract`.
- `tests/support/knobs.ts`: supplies `FUZZ_RUNS_PER_OPERATION`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module load.
- `tests/support/file-sandbox.ts`: `emptyFileSandbox` runs after each case.
- `src/infrastructure/runtime/readiness.ts`: `markServerListening()` is called so `GET /readyz` does not answer 503 under test.

## Notes
- The operation list comes from the spec walk, so new operations are covered without edits to this file.
- Multipart operations are skipped.
- A free string may legitimately return 200, so 4xx is enforced only for closed schemas given a `NEVER_LEGAL` value.
- `fc.assert` uses the pinned seed, `numRuns: FUZZ_RUNS_PER_OPERATION` and `endOnFailure: true`. Each operation test has a 120 s timeout.
- Per the file comment, teardown fails the run on any file a test caused, which is why the file sandbox is emptied after each case.
