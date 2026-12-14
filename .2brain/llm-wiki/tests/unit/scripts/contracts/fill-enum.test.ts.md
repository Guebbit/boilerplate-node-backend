---
source: tests/unit/scripts/contracts/fill-enum.test.ts
source_sha256: 6a58555d436ee0c96e0b6195e0fcb30a0fb2d4645bb0e86a3ffe82cdba66a953
context_sha256: 5407f9797fb53ed522f0fb29f33e3f3209891c97fc701ff06a00b3a025802bb3
generated_at: 2026-12-14T09:21:55.264782+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/fill-enum.test.ts

## Purpose
Unit tests for `withFilledEnums`, the post-bundle step that fills a schema marked `x-enum-from` with a list that lives outside the contract. The tests use minimal hand-built bundled documents and a hand-made source map, so they exercise the fill rule and its refusals rather than any real webhook-event data.

## Key elements
- `SOURCES`: the fixed sources passed to every case (`colours: ['red','green']`, `none: []`).
- `bundle(schema)`: builds a document with the schema both as component `Colour` and nested under a property of `Holder` (as a `structuredClone`), so placement is covered.
- `filled(document)`: runs `withFilledEnums` in place and returns `components.schemas`.
- `withFlag(extra)`: builds a document whose `Flag` schema (`x-enum-from: 'Flag'`) is referenced by a `flag` query parameter next to an `actor` parameter. `extra` adds more schemas.
- Fill behaviour covered:
  - The source is written into `enum` wherever the placeholder sits, and the markers are removed.
  - `x-enum-also` values are appended after the source's values.
  - The source is appended after a hand-written enum, which stays first.
  - A hand-written enum is kept whole when the marker names the schema itself and no source exists.
  - A document with no placeholder is left unchanged.
- "Open set nobody extends" cases:
  - With no values, the `Flag` schema and the parameter that `$ref`s it are dropped, and the other parameters are kept.
  - Once `SOURCES` includes `Flag`, the schema is filled normally and both parameters remain.
  - It throws (`Flag has no values.*cannot be dropped`) if something other than a parameter refers to the schema.
- Refusals:
  - An unknown source on an inline enum, or on a component schema whose name differs from the marker, throws `names no known source (...) and is not this schema's own name`.
  - A table-driven `it.each` covers an unknown source, an empty source, a duplicate between written values and the source, a non-string written enum, a duplicate in `x-enum-also`, and a non-string `x-enum-also`.

## Relationships
- `scripts/contracts/fill-enum.ts`: the module under test; only `withFilledEnums` is imported.
- `scripts/contracts/openapi-document.ts`: supplies the `OpenApiDocument` type for the fixtures.
- `tests/support/stub.ts`: supplies `asStub` (imported as `@tests/stub`), which casts the partial document literals to `OpenApiDocument`.

## Notes
- `withFilledEnums` mutates the document in place. Tests assert on the mutated document rather than a return value.
- The "own name" fallback applies only to a whole component schema. An inline property enum with an unknown marker is refused.
