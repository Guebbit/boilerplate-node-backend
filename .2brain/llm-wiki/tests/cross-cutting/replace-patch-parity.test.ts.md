---
source: tests/cross-cutting/replace-patch-parity.test.ts
source_sha256: d95d4a34f445d1ca9ecc59623a07b7ae91861358fa662d3455416fce19db3d82
context_sha256: 8909c440ad2a5856a0d0e54e36702abef3a60f2f25fa7871b74b9c6b4d52256d
generated_at: 2026-12-14T08:32:16.550205+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/replace-patch-parity.test.ts

## Purpose
A contract test that checks every path in the bundled OpenAPI spec that declares both a PUT and a PATCH. For each such path, the two request bodies must declare the same writable fields. The shared `createUpdateController` factory assumes the two bodies have the same shape, differing only in which properties are `required`. A field added to one body and forgotten on the other would be valid YAML in each schema alone, so only a cross-comparison catches it. Pairs are discovered by path, so there is no list to maintain.

## Key elements
- `Schema`, `Operation`, `Spec`: minimal local types covering only what the test reads (`$ref`, `allOf`, `oneOf`, `properties`, `additionalProperties`, `requestBody.content`, `paths`).
- `spec`: the bundled contract, parsed once via `readSpec()`. The bundle is used because it is the contract a client sees.
- `resolve(ref)`: follows a local `#/...` `$ref` through the spec object. Throws `unresolvable $ref` if the pointer leads nowhere.
- `shapeOf(schema)`: returns `{ names, extra }`. `names` is the set of non-`readOnly` property names, following `$ref` and `allOf`. `extra` is the concatenated `additionalProperties` signature.
- `extraOf(schema)`: turns `additionalProperties` into comparable text.
  - A boolean becomes its string value.
  - A schema becomes the sorted property names of its `$ref`/non-null `oneOf` member. Descriptions are ignored, so wording that differs by design does not count.
  - No `additionalProperties` gives `''`.
- `pairs`: all `[route, item]` entries that have both `put` and `patch`.
- Tests:
  - A canary test asserts that `/notes/{id}` is among the pairs, so an empty sweep cannot pass silently.
  - A parameterised `it.each(pairs)` compares PUT and PATCH for each pair, content type by content type.

## Relationships
- Imports `readSpec` from `@tests/spec-walk` (`tests/support/spec-walk.ts`) to load the bundled spec. That is the only dependency on a neighbor.

## Notes
- Only content types present in both PUT and PATCH are compared. `application/merge-patch+json` is PATCH-only, and the factory validates the JSON shape for both. The test requires at least one shared content type per pair.
- A guard asserts the compared body declares something (names or extra), so an empty body can't compare equal to anything.
- `required` is deliberately not compared, since it is expected to differ between PUT and PATCH.
- `readOnly` properties are excluded from the comparison.
