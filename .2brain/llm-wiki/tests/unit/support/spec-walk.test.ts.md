---
source: tests/unit/support/spec-walk.test.ts
source_sha256: 8fbac2d0e2bb7060d2cb636f7d604fc73b4338907171faf0243094966b3c58b8
context_sha256: 5247f9c8dcd078dae0c2b2628c9f13812520aca37574f858306e8751e97591eb
generated_at: 2026-12-14T09:34:54.583434+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/spec-walk.test.ts

## Purpose
Unit tests for the spec-walk helpers and the fuzz arbitrary builder, run against small purpose-written schemas. These pieces underpin the fuzz suite, so a regression here (e.g. `allOf` collapsing, `null` in a `type` array being ignored) would leave the fuzz passing while sending nothing useful. The tests pin each behavior so a failure names the cause rather than an endpoint.

## Key elements
- `specOf(schemas)`: local helper that builds a minimal spec document (`{ paths: {}, components: { schemas } }`).
- `describe('resolveSchema: allOf')`: checks that a wrapped `$ref` keeps its scalar type and pattern (plus a sibling `null` type), that several parts union their `properties` and `required` lists, and that `allOf` resolves under a property and in an `additionalProperties` map value.
- `describe('resolveSchema: null')`: checks that `oneOf: [$ref, null]` folds into the referenced node with `null` added to its `type`, that a `oneOf` of two real variants is left unchanged, and a table test of `isNullable` (bare null, type array with null, plain string, undefined).
- `describe('unsupportedKeywords')`: a 3.0-style `nullable` is reported; `unevaluatedProperties: false` is accepted; `unevaluatedProperties` with `true` or a schema value is still reported.
- `describe('arbitraryFor')`: nullable types draw `null` and real values; non-nullable never draws `null`; the bare `null` type draws only `null`; a nullable enum draws `null` and members; a resolved nullable wrapped string is only a string or `null`; map-of-objects schemas draw non-empty objects.
- `describe('securityRequiresAuth')`: table test. Absent or empty security means no auth, and a list containing `{}` (optional) means no auth. Any single required scheme, alternative schemes with none optional, or a cookie-only scheme require auth.

## Relationships
- `tests/support/spec-walk.ts`: source of `isNullable`, `resolveSchema`, `securityRequiresAuth`, `unsupportedKeywords` and the `SchemaNode` type, all under test (imported via `@tests/spec-walk`).
- `tests/support/spec-arbitraries.ts`: provides `arbitraryFor`, the arbitrary builder under test.
- `tests/support/stub.ts`: provides `asStub`, used to cast schemas with keywords that `SchemaNode` doesn't allow (`nullable`, `unevaluatedProperties` values).

## Notes
- The `asStub` cast on `nullable` is deliberate: `SchemaNode` no longer has that field, and the case simulates a 3.0 spec that 3.1 would silently ignore.
- The `arbitraryFor` tests are probabilistic, sampling with `fast-check` at fixed sizes (e.g. 400 draws) to assert that `null` and real values both appear.
