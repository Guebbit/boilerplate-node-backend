---
source: scripts/contracts/openapi-extensions.ts
generated_at: 2026-12-14T10:02:58.515335+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-extensions.ts

## Purpose
Lets one module extend another module's open enums, unions and objects through a fragment file of its own, `src/modules/<m>/openapi.<owner>.yaml`. The fragment carries an `x-extends` map and any schemas the union gains. The owner contract never names the extension, so deleting the extending module removes its additions. `<owner>` may be `root`, meaning the extended contract is `shared/contracts/openapi.root.yaml`. The step runs on the bundled document, like the other post-bundle steps in `./openapi-bundle`.

## Key elements
- `ExtensionFragment` – parsed fragment: `module`, `owner`, `file`, `extendsSchemas` (schema name to values or schema names appended), and `schemas` (the schemas the fragment adds).
- `extensionFragments(modulesRoot?, rootContract?)` – scans `src/modules/*/openapi.<owner>.yaml`, parses each, and validates that the owner and the extended schemas exist. Returns fragments ordered by module name, then file name.
- `enumSourcesOf(fragments)` – merges the appended enum values per schema name, in fragment order. These are fed to `withFilledEnums`.
- `checkExtensions(fragments)` – a `Step` that rejects an `x-extends` target that is missing from the bundle. It also rejects a target that is not a `oneOf` and has neither `x-enum-from` nor `x-properties-from` equal to its own name. It must run before `withFilledEnums`, which consumes the marker.
- `withExtensionSchemas(rootText, fragments, modulesRoot?)` – uses the `yaml` Document API to add each fragment schema to the root text as a `$ref` to the staged fragment file. Redocly then resolves the refs and fills the fragment's own `x-enum-from`. It throws if the root already declares a schema with the same name.
- `withPropertyExtensions` – referenced in the module docs as the step that adds `x-properties-from` parts to an object and drops the parts. It is outside the visible part of the file.
- Union handling – a step that appends a fragment's variants to a `oneOf` and to its discriminator mapping. A discriminator value is read from each variant's `properties.<disc>.enum[0]` by `discriminatorValueOf`. Only its doc comment start is visible, and it errors when a variant reuses a discriminator value.
- Internal helpers: `readFragment` (returns `undefined` when there is no `x-extends`), `requireOwner`, `schemasOf`.

## Relationships
- `./extends-map` – `parseExtendsMap` validates the `x-extends` value. `requireDeclared` is imported alongside it.
- `./fragments` – `readOpenApiFragment` reads the owner's contract file (a module's `openapi.yaml` or the root contract) to check that the extended schemas are declared.
- `./openapi-document` – supplies the `OpenApiDocument` and `Step` types for the post-bundle steps.
- `./openapi-bundle` – the bundler this step belongs to. The module doc says it runs on the bundled document, like that file's other post-bundle steps.
- `../modules-on-disk` – supplies `MODULES_ROOT` and `REPO_ROOT`.
- `src/infrastructure/object-guards` – supplies `isPlainObject`, used to narrow parsed YAML.
- Tests: `tests/unit/scripts/contracts/openapi-extensions.test.ts` covers this file directly. `authorization-bundle.test.ts` and `src/modules/notes/tests/integration/sitemap.test.ts` are also graph neighbors.

## Notes
- An empty or comment-only fragment file throws. It is not treated as "not an extension", so nothing is silently dropped.
- A file whose mapping has no `x-extends` is skipped without error, because it is another fragment kind.
- Fragment schemas go through redocly as `$ref`s rather than a hand-made merge. A bad `$ref` in a fragment therefore fails the bundle like any other.
- `withExtensionSchemas` re-serializes the root with `lineWidth: 0, indent: 4`.
- The docs say this approach was chosen over OpenAPI Overlay 1.0 because Overlay is OpenAPI-only (AsyncAPI has no twin) and would add a new tool beside the bundler's own `x-` steps.
- Related fragment-reading code lives in `scripts/contracts/fragments.ts`.
