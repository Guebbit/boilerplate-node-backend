---
source: tests/cross-cutting/replace-patch-parity.test.ts
source_sha256: d95d4a34f445d1ca9ecc59623a07b7ae91861358fa662d3455416fce19db3d82
context_sha256: 8909c440ad2a5856a0d0e54e36702abef3a60f2f25fa7871b74b9c6b4d52256d
generated_at: 2026-12-14T13:00:14.524651+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/replace-patch-parity.test.ts

## Purpose
A contract test that checks every path in the bundled OpenAPI spec declaring both a PUT and a PATCH. It asserts that the two request bodies declare the same writable fields. The shared `createUpdateController` factory relies on the two bodies having the same shape, apart from which properties are `required`. A field added to one body and not the other would pass schema validation on its own, so only a side-by-side comparison catches it. Pairs are discovered by path rather than from a maintained list, so the file is identical on every tier. It reads the bundled contract because that is what a client sees.

## Key elements
- `Schema`, `Operation`, `Spec`: minimal local interfaces covering only the parts of the spec the test reads (`$ref`, `allOf`, `oneOf`, `properties`, `additionalProperties`, `requestBody.content`, `paths`).
- `spec`: the bundle, parsed once via `readSpec()` and cast to `Spec`.
- `resolve(ref)`: follows a local `#/...` `$ref` through the spec object. It throws `unresolvable $ref ...` if the pointer leads nowhere.
- `shapeOf(schema)`: returns `{ names, extra }`. `names` is the set of writable (non-`readOnly`) property names, following `$ref` and merging `allOf` parts. `extra` is the concatenated `additionalProperties` signature.
- `extraOf(schema)`: turns `additionalProperties` into comparable text. A boolean becomes its string. A schema becomes its sorted property names, after following `$ref` and picking the non-null `oneOf` member. An absent value becomes `''`.
- `pairs`: all `[route, pathItem]` entries that have both `put` and `patch`.
- `describe('PUT/PATCH parity')` has two tests:
  - A canary test asserting `/notes/{id}` is among the pairs, so an empty sweep cannot pass silently.
  - An `it.each(pairs)` test that, for each content type present on both operations, compares the sorted writable names and the `extra` signature between PUT and PATCH.

## Relationships
- Imports `readSpec` from `tests/support/spec-walk.ts` (via the `@tests/spec-walk` alias) to load the bundled contract. It uses nothing else from that module.

## Notes
- Only content types present on both operations are compared. The test requires at least one shared type, so `application/merge-patch+json` (PATCH-only) is ignored.
- `required` is deliberately not compared. `readOnly` properties are excluded.
- `additionalProperties` descriptions are not compared, only shape, so descriptions that differ by design between PUT and PATCH do not fail the test.
- The test asserts that the left body declares something (names or extra). Otherwise two empty bodies would compare equal vacuously.
- `readSpec()` is cast to the local `Spec` type, so the test relies on that structure without type checking.
