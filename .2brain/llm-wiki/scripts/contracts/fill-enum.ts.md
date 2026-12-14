---
source: scripts/contracts/fill-enum.ts
source_sha256: 8b7bdb1d24a08884c2b1d721894aafa1aad8b8cce44fc6c73e3ececdb934f37b
context_sha256: 0dd67ed20346922778015b22b3ca05e58f4fef03be310a2ae903b3203206ec8a
generated_at: 2026-12-14T07:10:27.524259+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/fill-enum.ts

## Purpose
Implements the `x-enum-from` marker for the OpenAPI bundler. A schema declares an `enum` by source name, and this post-bundle step fills it from a list supplied by the bundler. This avoids copying values that live elsewhere (e.g. webhook event names from each module's `asyncapi.webhooks.yaml`) into a contract file, where they would drift. The file knows no source by name.

## Key elements
- `EnumSources`: type, `Readonly<Record<string, readonly string[]>>`. It maps a source name to its values.
- `withFilledEnums(document, sources)`: the only export. It walks the bundled document, fills every placeholder in place, then drops any schemas that ended up empty.
- `enumFor` (internal): computes the enum for one placeholder, in the order `written enum`, then `source values`, then `x-enum-also`. It validates the inputs and throws on errors.
- `fillIn` (internal): depth-first walk. It sets `enum`, deletes `x-enum-from` and `x-enum-also` so they don't reach the published contract, and records the names of schemas that came out empty.
- `dropEmptied`, `refersTo`, `isOwnName`, `isStringList` (internal): `dropEmptied` removes an emptied component schema and every parameter whose `schema` is only a `$ref` to it. `refersTo` finds `$ref`s. `isOwnName` and `isStringList` are the checks used in validation.

## Relationships
- `./openapi-document`: supplies the `OpenApiDocument` type and `HTTP_METHODS`. `dropEmptied` uses `HTTP_METHODS` to find operation-level `parameters`.
- `./openapi-bundle`: calls `withFilledEnums` as one of its post-bundle steps and passes in the sources object. Adding a source means adding one entry there.
- `tests/unit/scripts/contracts/fill-enum.test.ts`: unit tests for this module.
- The module comment mentions `./openapi-extensions` (`x-extends`), which is how another module appends values to an open enum. It is not imported here.

## Notes
- **Append mode:** if a hand-written `enum` sits beside `x-enum-from`, the written values stay and the source's values and `x-enum-also` are appended after them.
- **Open set with no extender:** with no written enum, a name that is not a known source is allowed only when it equals the component schema's own name (e.g. `AuditFlag`). The schema then gets no values and is dropped along with its parameters.
- **Inline enums are refused:** `isOwnName` only matches `#/components/schemas/<Name>`, so an inline property (`…/Foo/properties/kind`) can never use the own-name case.
- **Other errors:**
  - an unknown source name that isn't the schema's own name;
  - an empty named source with no written enum;
  - non-string-list `enum` or `x-enum-also`;
  - a duplicate value across written, source and also values.
- **Drop failure:** `dropEmptied` throws if anything other than a parameter still `$ref`s the emptied schema.
- **Mutation:** the document is modified in place and nothing is returned.
