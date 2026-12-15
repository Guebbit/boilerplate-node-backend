---
source: scripts/contracts/fill-enum.ts
source_sha256: 8b7bdb1d24a08884c2b1d721894aafa1aad8b8cce44fc6c73e3ececdb934f37b
context_sha256: 0dd67ed20346922778015b22b3ca05e58f4fef03be310a2ae903b3203206ec8a
generated_at: 2026-12-14T09:59:58.532836+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fill-enum.ts

## Purpose
Implements the `x-enum-from` marker for the OpenAPI bundler. A schema declares an enum by source name, and this post-bundle step fills it from a list that lives elsewhere. An example is webhook event names taken from each module's `asyncapi.webhooks.yaml`, so they cannot drift from a hand-copied list. The marker can also append to a hand-written enum, which is how one module extends another module's open enum (`x-extends`).

## Key elements
- `EnumSources`: type, a read-only map from source name to a list of strings. The bundler supplies it.
- `withFilledEnums(document_, sources)`: the only export. It mutates the bundled document in place. It fills every placeholder, then drops any open set that ended up empty.
- `enumFor` (internal): computes the enum for one placeholder. The result is the written `enum` values, then the source's values, then `x-enum-also`. It throws on:
  - an unknown source
  - an empty named source with no written enum
  - a malformed list
  - duplicate values
- `fillIn` (internal): recursive depth-first walk. It sets `enum`, deletes `x-enum-from` and `x-enum-also` so they do not reach the published contract, and records component schemas that ended with no values.
- `dropEmptied` (internal): removes an emptied schema and any parameter whose `schema` is only a `$ref` to it. It throws if anything else still references the schema.
- `isOwnName`, `refersTo`, `isStringList` (internal): small helpers.

## Relationships
- `openapi-bundle.ts` calls `withFilledEnums` after bundling and passes in the sources object. A new source is one more entry there.
- `openapi-document.ts` provides the `OpenApiDocument` type and the `HTTP_METHODS` list. `dropEmptied` uses them to find parameters on path items and operations.
- `tests/unit/scripts/contracts/fill-enum.test.ts` is the unit test for this module.

## Notes
- **Unsupplied source:** if a hand-written `enum` sits beside the marker and the source name is not in `sources`, the marker appends nothing. This is allowed only when the name equals the whole component schema's own name (for example `AuditFlag`). That is the case where the extending module is gone. Any other unknown name, such as a typo or an inline property that merely shares the name, throws.
- **Dropped open sets:** a schema with no written values and no extender is dropped. The check that its own name is the `x-enum-from` value applies only to top-level `#/components/schemas/<Name>` locations. Inline enums never qualify.
- **Error format:** error messages are prefixed `[openapi]` and include the JSON-pointer-like location.
- **Duplicates:** the duplicate check covers written, source and `x-enum-also` values together.
- **Adding a use:** a new use of an existing source needs only two lines in a fragment. The module itself knows no source by name.
