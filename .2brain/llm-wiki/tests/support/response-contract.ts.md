---
source: tests/support/response-contract.ts
source_sha256: 2a10c52bf6e4776dd7968843eb94f8891268d0960e1f4ad309240fc50aac28c5
context_sha256: 2265a2ab1a2a11c4170a788942daf1d1c38719727722c6f3414c9bab218d0989
generated_at: 2026-12-14T13:29:58.488016+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/response-contract.ts

## Purpose
Judges one captured HTTP response (a supertest `Response`) against the schema `openapi.yaml` declares for its operation and status. Orval emits one Zod schema per documented status (e.g. `Login200Response`, `Login422Response`), so success and error answers are each checked against their own exact shape. `strict.response` makes those schemas reject unknown fields. Redirects and binary bodies need no special-casing, because orval emits `zod.unknown()` for responses with no JSON schema.

## Key elements
- `assertResponseMatchesContract(response)`: the main entry point. It throws a plain `Error` when the status is undocumented for a matched operation or the body doesn't match. An undeclared path returns silently, because that is the 404-envelope test's job. It first runs `assertProblemMediaType` and `assertNoPutValidator`. The rest of the function is cut off in the source I was given.
- `undocumentedCodes(operationId, status, body)`: returns the codes in an error body's `errors[]` that are neither `scope: app` in the catalogue nor listed in the operation's `x-error-codes` for that status.
- `nullPathsIn(value, at?)`: returns dotted paths where a JSON value is `null`. Responses should never carry `null`, since an unset value is an absent key. This also covers free-form objects the generated schemas accept whole.
- `isPackedRuleOperand(operationId, path)`: whether a null path is a packed permission rule's `deletedAt` operand on a session answer. The session operations are `login`, `loginTwoFactor`, `loginRestore`, `getAccount`, `requestEmailChange` and `refreshToken`. The path must match `[account.]abilities.(tenant|platform).N.2.deletedAt`.
- Internal helpers:
  - `operationFor` maps method and path to an operation id. Among matching routes, the one with the fewest `{param}` segments wins.
  - `schemaFor` looks up `<PascalCase operationId><status>Response` in the generated schema module.
  - `assertProblemMediaType` requires error responses with a JSON body to be `application/problem+json`. Empty bodies and `text/*` are skipped.
  - `assertNoPutValidator` forbids `ETag` and `Last-Modified` on PUT answers (RFC 9110 §9.3.4).
  - `assertWriteTagIsReal` requires that any `ETag` on a non-GET/HEAD answer matches `OWN_ETAG` (`"<counter>.<digest>"`) and is declared by the operation in the spec.
- Module-level tables, built once at import: `DECLARED_ROUTES`, `REQUIRED_HEADERS`, `ERROR_CODES`, `DECLARED_HEADERS`, and `responseSchemaModule`. The last is a spread copy of the `@api/schemas.zod` namespace (the orval-generated Zod schemas) so exports can be looked up by a computed name without a cast.

## Relationships
- `tests/support/spec-walk.ts`: supplies `listOperations`, `requiredResponseHeaders`, `errorCodeIndex`, `declaredResponseHeaders` and the `HttpMethod` type. These build the route and header tables.
- `tests/support/contract.ts`: calls `assertResponseMatchesContract` from one shared `afterEach`.
- `tests/fuzz/endpoints.fuzz.test.ts`: calls it directly once per generated request. A mismatch therefore throws inside the `fast-check` property and shrinks to the smallest failing input.
- `tests/unit/support/response-contract.test.ts`: the unit tests for this module.
- `tests/fuzz/negative.fuzz.test.ts` and `tests/support/schema.ts`: listed as graph neighbors. The visible code shows no direct interaction with them.

## Notes
- The route regex turns each `{param}` into `[^/]+`, anchored at both ends. A literal path like `/products/search` can therefore also match `/products/{id}`, which is why the fewest-params tie-break exists.
- `assertProblemMediaType` runs for every path, declared or not, so the catch-all 404 and the 405 are held to `application/problem+json` too.
- `assertWriteTagIsReal` acts as a canary that `dropUnownedValidators` (the app-level hook that strips Express's own byte-hash ETag) keeps working. A route that legitimately emits its own ETag must be marked `x-versioned` in the spec.
- The method lookup relies on Node reporting verbs upper-case while `HttpMethod` is lower-case.
