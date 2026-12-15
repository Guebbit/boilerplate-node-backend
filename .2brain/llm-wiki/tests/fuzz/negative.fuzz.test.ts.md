---
source: tests/fuzz/negative.fuzz.test.ts
source_sha256: 52c08812b2b01391721280999ac7151fdc5e72cb4ccdac0bc5424f5d1dd54da4
context_sha256: f10d3bff472ac5bd79d6c440ec9edb4e9f4e8b469d82a80fe02eed37770666e6
generated_at: 2026-12-14T13:05:06.427511+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/fuzz/negative.fuzz.test.ts

## Purpose
Negative fuzz test that replaces one path or query parameter at a time with a spec-invalid value for every operation in the OpenAPI spec. It complements the valid-value fuzzer (`endpoints.fuzz.test.ts`) and the 422 body sweeps. It asserts that no value ever causes a 5xx. It also asserts a 4xx where the parameter's schema is closed (enum, number, boolean, contract id).

## Key elements
- `SEED`: read from `RANDOM_DATA_SEED`, or rolled randomly. It is printed to the console so a failing run can be reproduced.
- `NEVER_LEGAL`: values no closed schema can accept, such as a NUL byte, SQL and NoSQL injection strings, a path traversal string, a script tag, an emoji, a bidi-override string and a 5000-character string.
- `EDGE_VALUES`: values a loose schema may accept or refuse (`''`, `-1`, `1e999`, `NaN`, `null` and similar). The only demand here is no 5xx.
- `Target`: a `{kind: 'path' | 'query', name, closed}` descriptor for one attackable parameter.
- `isClosed(node)`: true for a contract id, an enum, or an `integer`, `number` or `boolean` type.
- `targetsOf(operation)`: builds the `Target` list from an operation's path and query parameters.
- `ATTACKABLE`: operations from `listOperations()` that are not multipart and have at least one target.
- `attackedUrl(...)`: for query targets, appends `?name=value`. For path targets, it swaps the matching URL segment for the encoded hostile value. Both name and value are URI-encoded.
- `describe('negative fuzzing')`: a sanity test that more than 20 attackable operations exist and at least one target is closed. This stops the suite passing by testing nothing.
- `describe.each(ATTACKABLE)`: one property test per operation. It authenticates as `admin`, seeds a world, builds a valid URL and body, and runs `fc.asyncProperty` over `(target, value)` pairs. Each response must be below 500 and must pass `assertResponseMatchesContract`. A response below 400 is a failure when the target is closed and the value is in `NEVER_LEGAL`. It uses `numRuns: FUZZ_RUNS_PER_OPERATION`, `endOnFailure: true` and a 120s timeout.
- `describe('query-string shapes no schema describes')`: sends odd query strings to every GET that has query parameters. The shapes are `a[$ne]=1`, repeated keys, nested brackets, a bare `=1`, `%` and a malformed percent escape. Each must answer below 500, and the test asserts more than 5 such operations exist.

## Relationships
- `tests/support/spec-walk.ts` supplies `listOperations`, `Operation` and `SchemaNode`.
- `tests/support/spec-ids.ts` supplies `isContractId`.
- `tests/support/spec-world.ts` supplies `seedWorld`, `buildUrl` and `requiredHeadersOf`, which produce the valid baseline request.
- `tests/support/spec-arbitraries.ts` supplies `bodyArbitraryFor`, used to generate request bodies.
- `tests/support/api.ts` and `tests/support/http.ts` provide the HTTP client. The file imports `api` and `authenticateAs` through the `@tests/http` alias.
- `tests/support/response-contract.ts` supplies `assertResponseMatchesContract`.
- `tests/support/setup-test-db.ts` supplies `setupTestDb()`.
- `tests/support/knobs.ts` supplies `FUZZ_RUNS_PER_OPERATION`.
- `tests/support/file-sandbox.ts` supplies `emptyFileSandbox`.
- `src/infrastructure/runtime/readiness.ts` supplies `markServerListening`. It is called so `GET /readyz` does not return 503 under test.
- `src/modules/account/services/export.ts` supplies `settleInlineExports`. It is awaited in `afterEach`, before the file sandbox is emptied.

## Notes
- Multipart operations are skipped, as in the valid-value fuzzer.
- A free string parameter may legitimately return 200, so a 4xx is only required for closed schemas given a `NEVER_LEGAL` value.
- Export requests write their file after the 202, and teardown fails on a leftover file. This is why `afterEach` settles inline exports first.
- Only one parameter is attacked per request. All other parameters, headers and the body stay valid.
