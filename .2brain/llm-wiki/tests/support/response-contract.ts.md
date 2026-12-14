---
source: tests/support/response-contract.ts
source_sha256: 2a10c52bf6e4776dd7968843eb94f8891268d0960e1f4ad309240fc50aac28c5
context_sha256: 2265a2ab1a2a11c4170a788942daf1d1c38719727722c6f3414c9bab218d0989
generated_at: 2026-12-14T08:50:08.808759+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/response-contract.ts

## Purpose
Judges one captured HTTP response (a supertest `Response`) against the schema `openapi.yaml` declares for its operation and status. It uses the per-status Zod schemas that orval generates (`Login200Response`, `Login422Response`, and so on), so success and error answers are each checked against their own documented shape. It also enforces several cross-cutting response rules: problem media type, no `null` values, header rules, and documented error codes.

## Key elements
- `assertResponseMatchesContract(response)`: main entry point. It throws a plain `Error` on a mismatch. It returns without throwing for an undeclared path. It throws for a matched operation that answers an undocumented status, or whose body doesn't fit the schema. Before the body check it runs `assertProblemMediaType` and `assertNoPutValidator`.
- `undocumentedCodes(operationId, status, body)`: returns the codes in an error body's `errors[]` that are neither app-scoped in the catalogue nor listed in the operation's `x-error-codes` for that status.
- `nullPathsIn(value, at?)`: returns the dotted paths where a parsed JSON body holds `null`. It also covers free-form objects that the generated schemas accept whole.
- `isPackedRuleOperand(operationId, path)`: true only for a packed permission rule's `deletedAt` null operand (`abilities.(tenant|platform).N.2.deletedAt`, optionally under `account.`) on a session answer. Those operations are `login`, `loginTwoFactor`, `loginRestore`, `getAccount`, `requestEmailChange` and `refreshToken`. Any other `null` is still refused.
- Module-level tables, built once from `spec-walk`:
  - `DECLARED_ROUTES`: method, anchored path regex, `operationId` and `paramCount` per operation.
  - `REQUIRED_HEADERS`: headers the spec marks `required`.
  - `ERROR_CODES`: app-wide and per-operation error codes.
  - `DECLARED_HEADERS`: every header the spec declares, per operation and status.
- Private helpers:
  - `operationFor`: matches method and path to an operation, and prefers the match with the fewest `{param}` segments.
  - `schemaFor`: looks up `<PascalCase operationId><status>Response` in the generated module.
  - `assertProblemMediaType`: an error response with a JSON body must be `application/problem+json`. `text/*` and empty bodies are skipped.
  - `assertNoPutValidator`: a PUT answer must not carry `ETag` or `Last-Modified`.
  - `assertWriteTagIsReal`: a non-GET/HEAD `ETag` must match `OWN_ETAG` (`"<counter>.<digest>"`) and be documented for the operation (`x-versioned`).

## Relationships
- `tests/support/spec-walk.ts` supplies `listOperations`, `requiredResponseHeaders`, `declaredResponseHeaders`, `errorCodeIndex` and the `HttpMethod` type.
- `tests/support/contract.ts` calls this from one shared `afterEach`.
- `tests/fuzz/endpoints.fuzz.test.ts` calls it directly once per generated request. A mismatch therefore throws inside the `fast-check` property and shrinks to the smallest failing input.
- `tests/unit/support/response-contract.test.ts` is its unit test.
- `tests/support/schema.ts` and `tests/fuzz/negative.fuzz.test.ts` are graph neighbors. The visible code doesn't show how they interact with this file.

## Notes
- The generated Zod schemas come from `@api/schemas.zod`, and `strict.response` in the orval setup is what makes them reject unknown fields.
- A redirect or binary body (a 302, the invoice PDF) needs no special-casing. Orval emits `zod.unknown()` for responses with no JSON schema, and that accepts anything.
- `responseSchemaModule` spreads the namespace import into a plain object. This gives it an index signature, so exports can be looked up by a runtime name without a cast. `isZodType` narrows the looked-up value.
- Literal and templated sibling paths can both match (`/products/search` against `/products/{id}`). The fewest-`{param}` rule resolves this.
- The `ETag` and `Last-Modified` checks are canaries for `dropUnownedValidators`, which is meant to strip those headers. They are judged on every PUT or write the suite makes.
- The media-type check applies to every path, declared or not, because the catch-all 404 and the 405 belong to no operation.
- Verb casing: Node reports upper-case methods, while `HttpMethod` is lower-case. The file's comment says the app only issues the five methods the spec can declare.
