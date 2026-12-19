---
source: scripts/contracts/openapi-extensions.ts
source_sha256: de89edd53123c6994b7f324ed52d7e2caf99b17e19e4cb5442a080546e004bf3
context_sha256: 16cf67df3cd9dd317778c9d73710669b0415b2721b3d14c1471078f79b2dbe23
generated_at: 2026-12-19T06:03:52.804717+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-extensions.ts

## Purpose
Lets one module extend another module's open enums, `oneOf` unions and object schemas through a fragment file of its own, `src/modules/<m>/openapi.<owner>.yaml`. The fragment carries an `x-extends` map and any schemas a union gains. `<owner>` is the module being extended, or `root` for `shared/contracts/openapi.root.yaml`. The owner never names the extension. If the extending module is deleted, its fragment goes with it and the owner's contract falls back to its own values.

## Key elements
- `ExtensionFragment`: a parsed fragment with `module`, `owner`, `file`, `extendsSchemas` (schema name to appended values or schema names) and `schemas` (the schemas the fragment adds).
- `extensionFragments(modulesRoot?, rootContract?)`: scans each module directory for files matching `openapi.<owner>.yaml`. It parses them and returns them ordered by module name, then file name. It validates that each owner contract exists and declares every `x-extends` target. Both paths default to the real repo and can be pointed at a scratch tree.
- `enumSourcesOf(fragments)`: merges the appended values per schema name, for `withFilledEnums` (in `./fill-enum`).
- `checkExtensions(fragments)`: a post-bundle `Step`. It throws if an `x-extends` target is missing from the bundle. It also throws if the target is not a `oneOf` and has no `x-enum-from: <name>` or `x-properties-from: <name>`. It must run before `withFilledEnums`, which consumes the marker.
- `withExtensionSchemas(rootText, fragments, modulesRoot?)`: stages each fragment schema in the root document as a `$ref` to `../../src/modules/<module>/<file>#/components/schemas/<name>`. This is done with the `yaml` Document API. Redocly then resolves the fragment's refs, so a bad `$ref` fails the bundle like any other. It throws if the root already declares a schema with that name.
- `withPropertyExtensions` (referenced in the header doc): the step that adds property parts to objects with `x-properties-from`.
- Internal helpers:
  - `readFragment` returns `undefined` when a file has no `x-extends`.
  - `requireOwner` checks the owner exists and declares each target.
  - `schemasOf` creates `components.schemas` if absent.
  - `discriminatorValueOf` reads a union variant's discriminator from `properties.<prop>.enum[0]`.

## Relationships
- `./extends-map`: `parseExtendsMap` validates the `x-extends` value, and `requireDeclared` is imported alongside it.
- `./fragments`: `readOpenApiFragment` reads the owner's contract (or the root contract) to check declared schemas.
- `./openapi-document`: supplies the `OpenApiDocument` and `Step` types.
- `./openapi-bundle`: the header says this step runs on the bundled document, like the bundler's other post-bundle steps.
- `../modules-on-disk`: supplies `MODULES_ROOT` and `REPO_ROOT` as defaults.
- `src/infrastructure/object-guards`: `isPlainObject` guards the parsed YAML.
- Tests: `tests/unit/scripts/contracts/openapi-extensions.test.ts` and `authorization-bundle.test.ts` exercise it. `src/modules/notes/tests/integration/sitemap.test.ts` is also a graph neighbor.

## Notes
- An empty or comment-only fragment throws rather than being treated as "not an extension". A mapping without `x-extends` is silently skipped, as another fragment kind.
- Errors are prefixed `[openapi] <file>`.
- The file deliberately does not use OpenAPI Overlay 1.0. The header gives two reasons: Overlay is OpenAPI-only (AsyncAPI has no equivalent), and it would be a new tool beside the bundler's own `x-` steps.
- Further steps (union variant appending with discriminator mapping, `withPropertyExtensions`) exist, but the visible content ends before them.
- The header's `@see` points to a design document on extending another module's contract. It is not one of this file's graph neighbors.
