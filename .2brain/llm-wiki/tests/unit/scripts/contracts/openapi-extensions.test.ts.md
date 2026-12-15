---
source: tests/unit/scripts/contracts/openapi-extensions.test.ts
source_sha256: 37da12f9ae125b2680eb97af7b26b93e22c969cee065a9a5f1e547c6c74dfc7d
context_sha256: 4e800af266d6643545ba0ad7b2ea6ac32147fdd3c32955c34bcb6168eee40a6e
generated_at: 2026-12-14T14:08:24.529732+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/openapi-extensions.test.ts

## Purpose
Unit tests for `scripts/contracts/openapi-extensions.ts`, a module that lets one module extend another module's enums and unions with a fragment of its own. The tests use scratch module trees in temp directories and a minimal bundle. They check the merge rule and its refusals, not the modules that use extensions today.

## Key elements
- **`modulesWith(files)`**: creates a temp `src/modules` directory with a default owner contract (the `owner` module's `openapi.yaml`) plus the given `<module>/<file>` texts. Each temp root is tracked in `roots` and removed in `afterEach`.
- **Fixtures**:
  - `OWNER`: the owner contract, with `Kind` (an enum with `x-enum-from`) and `Notice` (an empty `oneOf`).
  - `VARIANT`: a `ShopNotice` schema.
  - `FRAGMENT`: a shop-like fragment file for the `owner` module, with `x-extends` for `Kind` and `Notice`.
  - `bundle()`: a stub `OpenApiDocument` (built with `asStub`) holding an open enum and a discriminated union.
  - `partsBundle()`: a stub bundle for the property-extension tests, with an `Answer` schema carrying `x-properties-from` and parts `AnswerA` and `AnswerB`.
- **Helpers**: `fragmentsOf(text)` returns the extensions found in a scratch tree. `run(text, document?)` applies `withUnionExtensions` and returns the schemas. `partB(document)` returns the bundle's `AnswerB` part.
- **`describe('extensionFragments')`**: checks that it:
  - finds fragment files (named `openapi.<owner>.yaml`) that carry `x-extends` and skips other `openapi.*` files;
  - throws on an empty or comment-only fragment;
  - throws on an `x-extends` that is not a map of string lists;
  - throws when the owner module has no contract;
  - throws when `x-extends` names a schema the owner does not declare.
- **`describe('enumSourcesOf')`**: checks that values several fragments append to the same schema are joined in fragment order.
- **`describe('checkExtensions')`**: accepts an enum with `x-enum-from` or a `oneOf`. It refuses a missing target, and a target that is neither a `oneOf` nor declares `x-enum-from`.
- **`describe('withExtensionSchemas')`**: checks that it adds fragment schemas to the root as `$ref`s to the staged file. It returns the root unchanged when there are no fragments, and refuses a schema name the root already declares.
- **`describe('withUnionExtensions')`**: checks that it:
  - appends variants to `oneOf` and maps each under its discriminator value;
  - reads the value from the union's own `propertyName`;
  - moves fragment schemas to the end of the schema list, in fragment order;
  - leaves enum keys alone;
  - ignores a target with no `oneOf`;
  - refuses an undeclared variant, a variant with no discriminator value, and a value two variants share.
- **`describe('withPropertyExtensions')`**: starts after the point where the visible content ends.

## Relationships
- Imports `checkExtensions`, `enumSourcesOf`, `extensionFragments`, `withExtensionSchemas`, `withPropertyExtensions` and `withUnionExtensions` from `scripts/contracts/openapi-extensions.ts`, which is the module under test.
- Uses the `OpenApiDocument` type from `scripts/contracts/openapi-document.ts` to type the stub bundles.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build partial documents and to cast them for mutation.
- `scripts/contracts/build-bundles.ts` is a graph neighbor, but the visible content shows no direct interaction with it.

## Notes
- Fragment files are named `openapi.<owner>.yaml`. The owner is taken from the filename, and the fragment's module from its directory.
- An empty fragment is treated as a mistake and refused, not skipped.
- The tests write to real temp directories (`os.tmpdir()`), not an in-memory filesystem.
- `withExtensionSchemas` takes the modules root as an extra argument, and the staged `$ref` it produces is a relative path of the form `../../src/modules/<module>/openapi.<owner>.yaml#/components/schemas/<Name>`.
