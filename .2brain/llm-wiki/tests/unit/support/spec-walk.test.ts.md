---
source: tests/unit/support/spec-walk.test.ts
source_sha256: 8fbac2d0e2bb7060d2cb636f7d604fc73b4338907171faf0243094966b3c58b8
context_sha256: 5247f9c8dcd078dae0c2b2628c9f13812520aca37574f858306e8751e97591eb
generated_at: 2026-12-14T14:19:54.731470+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/spec-walk.test.ts

## Purpose
Unit tests for the spec walk (`resolveSchema`, `isNullable`, `unsupportedKeywords`, `securityRequiresAuth`) and the fuzz arbitrary builder (`arbitraryFor`), run against small purpose-written schemas. They are the fuzz suite's foundation: if `allOf` collapsed or `null` in a `type` array were ignored, the fuzz would stay green while sending nothing useful. Pinning each behavior here means a failure names the cause rather than an endpoint.

## Key elements
- `specOf(schemas)` — local helper that builds a minimal spec document (`paths: {}` plus `components.schemas`).
- `describe('resolveSchema: allOf')` — checks that a wrapped `$ref` string keeps its type and pattern plus a sibling `null` type, that several parts union their `properties` and `required` lists, and that `allOf` resolves under a property and as `additionalProperties` (map values).
- `describe('resolveSchema: null')` — checks that `oneOf: [$ref, null]` folds into the referenced node with `null` added to its type, and that a `oneOf` of two real variants is left unchanged. A table-driven `isNullable` test covers the bare `null` type, a type array containing `null`, a plain string, and `undefined`.
- `describe('unsupportedKeywords')` — a 3.0 `nullable` is reported. `unevaluatedProperties: false` is accepted. `unevaluatedProperties` with `true` or a schema object is still reported.
- `describe('arbitraryFor')` — uses `fc.sample` to check these draws:
  - nullable fields yield `null` and also non-null values;
  - non-nullable fields never yield `null`;
  - the bare `null` type yields only `null`;
  - a nullable enum yields both `null` and its members;
  - a resolved nullable-`$ref` string yields a string or `null`, never an object;
  - a map of objects yields non-empty objects.
- `describe('securityRequiresAuth')` — table-driven. No auth is required for an absent or empty `security`, or when `{}` is among the alternatives (optional). Auth is required for a single scheme, for alternative schemes with none optional, and for a cookie-only scheme.

## Relationships
- `tests/support/spec-walk.ts` (imported as `@tests/spec-walk`) — supplies `resolveSchema`, `isNullable`, `securityRequiresAuth`, `unsupportedKeywords` and the `SchemaNode` type under test.
- `tests/support/spec-arbitraries.ts` (`@tests/spec-arbitraries`) — supplies `arbitraryFor`, the fast-check arbitrary builder under test.
- `tests/support/stub.ts` (`@tests/stub`) — supplies `asStub`, used to cast schemas with keywords that `SchemaNode` no longer types (such as `nullable` and `unevaluatedProperties` values).

## Notes
- The `asStub<SchemaNode>` cast on `nullable` is deliberate: `SchemaNode` has no `nullable`, and the test models a 3.0 spec.
- The sampling tests are probabilistic (400 draws for the nullable cases) and assert presence or absence of `null` rather than exact values, except for the bare `null` type, which is deterministic.
