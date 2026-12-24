---
source: tests/unit/support/spec-walk.test.ts
source_sha256: f9b495371cac0877c69cd4ff5685dde196bc063861671c90d3535ac7ab1899d4
context_sha256: 5247f9c8dcd078dae0c2b2628c9f13812520aca37574f858306e8751e97591eb
generated_at: 2026-12-24T04:40:55.569749+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/spec-walk.test.ts

## Purpose
Unit tests for the fuzz suite's two foundations: the OpenAPI spec walk (`@tests/spec-walk`) and the arbitrary builder (`@tests/spec-arbitraries`). They run on small hand-written schemas so a regression (for example `allOf` collapsing, or `null` in a `type` array being ignored) fails here with a clear cause. Without them the fuzz suite would stay green while sending nothing useful.

## Key elements
- `specOf(schemas)`: helper that builds a minimal spec document, `{ paths: {}, components: { schemas } }`.
- `describe('resolveSchema: allOf')`: checks these behaviors.
  - A wrapped `$ref` string keeps its scalar type and `pattern`, plus the sibling `null` type.
  - Several parts have their `properties` and `required` lists unioned.
  - `allOf` resolves under a property.
  - `allOf` resolves in the `additionalProperties` value schema of a map.
- `describe('resolveSchema: null')`:
  - `oneOf: [$ref, {type:'null'}]` folds into the referenced node with `null` added to its type.
  - A `oneOf` of two real variants is left unchanged.
  - A table-driven `isNullable` test covers the bare null type, a type array containing null, a plain string and `undefined`.
- `describe('unsupportedKeywords')`:
  - A 3.0-style `nullable` is reported.
  - `unevaluatedProperties: false` is accepted.
  - `unevaluatedProperties` with `true` or a schema is still reported.
- `describe('arbitraryFor')`: samples with `fc.sample`.
  - A nullable field draws both `null` and non-empty strings.
  - A non-nullable string never draws `null`.
  - The bare null type draws only `null`.
  - A nullable enum draws both `null` and enum members.
  - A resolved nullable wrapped string draws only a string or `null`, never an object.
  - A map with object values draws non-empty maps.
- `describe('securityRequiresAuth')`: a table test. Absent security, an empty list, or a list with an empty `{}` alternative is not auth-required. A single scheme, several alternatives with none optional, and a cookie-only scheme are auth-required.

## Relationships
- Imports `isNullable`, `resolveSchema`, `securityRequiresAuth`, `unsupportedKeywords` and the `SchemaNode` type from `tests/support/spec-walk.ts` (via the `@tests/spec-walk` alias). This is the code under test.
- Imports `arbitraryFor` from `tests/support/spec-arbitraries.ts` (alias `@tests/spec-arbitraries`), also under test.
- Imports `asStub` from `tests/support/stub.ts` (alias `@tests/stub`). It is used to cast schemas that carry keywords `SchemaNode` no longer types, such as `nullable` and `unevaluatedProperties`.

## Notes
- The `nullable` test deliberately uses a type cast. `SchemaNode` has no `nullable` field, and the test models a 3.0 spec that 3.1 would silently ignore.
- The `arbitraryFor` tests are probabilistic. They draw 400 samples to check that `null` appears, so they rely on a large sample size rather than a fixed seed.
- `describe`, `it` and `expect` are used without imports, so they come from global test setup.
