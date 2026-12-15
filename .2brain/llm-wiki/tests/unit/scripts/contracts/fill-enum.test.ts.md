---
source: tests/unit/scripts/contracts/fill-enum.test.ts
source_sha256: 6a58555d436ee0c96e0b6195e0fcb30a0fb2d4645bb0e86a3ffe82cdba66a953
context_sha256: 5407f9797fb53ed522f0fb29f33e3f3209891c97fc701ff06a00b3a025802bb3
generated_at: 2026-12-14T14:07:23.954552+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/fill-enum.test.ts

## Purpose
Unit tests for `withFilledEnums`, the post-bundle step that fills a schema marked `x-enum-from` with a list that lives outside the contract. The tests use minimal hand-built OpenAPI documents and a fixed source map, so they check the fill rule and its refusals rather than any real webhook events.

## Key elements
- `SOURCES` — fixed sources handed to every case: `colours` (`['red', 'green']`) and `none` (empty).
- `bundle(schema)` — builds a document with the schema both as component `Colour` and nested as a property of `Holder`, to check the fill works wherever the placeholder sits.
- `filled(document)` — runs `withFilledEnums` in place and returns `components.schemas`.
- `withFlag(extra)` — builds a document with an open-set `Flag` schema (`x-enum-from: 'Flag'`) used by a `/audit` query parameter next to an unrelated `actor` parameter. `extra` adds more component schemas.
- Test cases cover:
  - Fill: the source is written into `enum` and the markers are removed. `x-enum-also` values are appended after the source's values. The source is appended after a hand-written enum, which stays first.
  - Own-name fallback: a hand-written enum is kept whole when no source is supplied and `x-enum-from` equals the schema's own name. A different name is refused. An inline (non-component) schema is also refused, since only a component schema has a name of its own.
  - Open set nobody extends: the schema and the parameter `$ref`-ing it are dropped, and other parameters stay. It is filled normally once a source named `Flag` is supplied. Dropping is refused if something other than a parameter refers to it (`/Flag has no values.*cannot be dropped/`).
  - A document with no placeholder is left unchanged.
  - A table-driven `it.each` of refusals: unknown source, empty source, a written value repeated by the source, a non-string written enum, a repeated `x-enum-also` value, and a non-string `x-enum-also` list.

## Relationships
- `scripts/contracts/fill-enum.ts` — the module under test; `withFilledEnums(document, sources)` is the only export used.
- `scripts/contracts/openapi-document.ts` — supplies the `OpenApiDocument` type for the built documents.
- `tests/support/stub.ts` — `asStub` (imported as `@tests/stub`) casts the partial literal documents to `OpenApiDocument`.

## Notes
- `withFilledEnums` mutates the document in place, so tests assert on the same object they passed in.
- Error messages are matched by regex. They include "names no known source (X) and is not this schema's own name", "source none is empty", "the same value twice", "must be a list of strings" and "list of strings".
