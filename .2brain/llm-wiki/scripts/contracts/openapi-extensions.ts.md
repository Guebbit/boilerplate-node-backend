---
source: scripts/contracts/openapi-extensions.ts
source_sha256: de89edd53123c6994b7f324ed52d7e2caf99b17e19e4cb5442a080546e004bf3
context_sha256: 16cf67df3cd9dd317778c9d73710669b0415b2721b3d14c1471078f79b2dbe23
generated_at: 2026-12-14T07:13:22.921044+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-extensions.ts

## Purpose
Lets one module extend another module's open enums, unions and objects from a fragment of its own. A module ships `src/modules/<m>/openapi.<owner>.yaml` with an `x-extends` map plus any new schemas. The owner is a module, or `root` for `shared/contracts/openapi.root.yaml`. This file discovers and validates those fragments, then stages and applies them during the bundle. The owner never names its extensions, and deleting the extending module removes its contribution.

## Key elements
- `ExtensionFragment` – parsed fragment: `module`, `owner`, `file`, `extendsSchemas` (schema name to appended values or schema names), and `schemas` (the schemas it adds).
- `extensionFragments(modulesRoot?, rootContract?)` – scans `src/modules/*/openapi.<owner>.yaml` (name matched by `FRAGMENT_NAME`). It parses each file and verifies the owner and the extended schemas exist. Results are sorted by module name, then file name.
- `enumSourcesOf(fragments)` – merges appended values per schema name, in fragment order, for `withFilledEnums`.
- `checkExtensions(fragments)` – a `Step` that throws if an `x-extends` target is missing from the bundle. It also throws if the target is neither a `oneOf` nor marked `x-enum-from: <name>` / `x-properties-from: <name>`. It must run before `withFilledEnums` consumes the marker.
- `withExtensionSchemas(rootText, fragments, modulesRoot?)` – uses the `yaml` Document API to add each fragment schema to the root as a `$ref` to the staged fragment file. Redocly then resolves refs and fills the fragment's own `x-enum-from`. It throws if the root already declares the schema name.
- Internal helpers:
  - `readFragment` parses a file and returns `undefined` when it has no `x-extends`.
  - `requireOwner` checks that the owner contract exists and declares each extended schema.
  - `schemasOf` returns the document's schema map, creating it if absent.
  - `discriminatorValueOf` reads a variant's `properties.<prop>.enum[0]`.
- The file also references `withPropertyExtensions` and has a step that appends variants to a union and its discriminator mapping. That part lies past the portion of the file shown here.

## Relationships
- `./extends-map`: `parseExtendsMap` validates the `x-extends` value, and `requireDeclared` is also imported from it.
- `./fragments`: `readOpenApiFragment` reads the owner's contract to check its declared schemas.
- `./openapi-document`: supplies the `OpenApiDocument` and `Step` types.
- `./openapi-bundle`: the docs describe this as running on the bundled document, like that file's other post-bundle steps.
- `../modules-on-disk`: provides `MODULES_ROOT` and `REPO_ROOT`.
- `src/infrastructure/object-guards`: provides `isPlainObject`.
- Tests: `tests/unit/scripts/contracts/openapi-extensions.test.ts` covers this file directly. `authorization-bundle.test.ts` and `src/modules/notes/tests/integration/sitemap.test.ts` are related neighbors.

## Notes
- An empty or comment-only fragment throws rather than being skipped, so a module cannot silently lose its additions. A mapping without `x-extends` is treated as another fragment kind and ignored.
- A union variant's discriminator value comes from its `code.enum`, per the module docs.
- The staged `$ref` path is `../../src/modules/<module>/<file>`. The root document is re-serialized with `indent: 4` and `lineWidth: 0`.
- Not OpenAPI Overlay 1.0, which is OpenAPI-only (AsyncAPI has no twin) and would add a new tool beside the bundler's own `x-` steps.
