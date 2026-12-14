---
source: tests/unit/scripts/contracts/openapi-extensions.test.ts
source_sha256: 37da12f9ae125b2680eb97af7b26b93e22c969cee065a9a5f1e547c6c74dfc7d
context_sha256: 4e800af266d6643545ba0ad7b2ea6ac32147fdd3c32955c34bcb6168eee40a6e
generated_at: 2026-12-14T09:22:55.733576+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/openapi-extensions.test.ts

## Purpose
Unit tests for `scripts/contracts/openapi-extensions`, a module that lets one module extend another module's enums and unions through a fragment of its own. The tests use scratch module trees in the OS temp dir and a minimal in-memory bundle. They check the merge rule and the module's refusals, not the modules that use it today.

## Key elements
- **`modulesWith(files)`**: creates a temp `src/modules` tree. It always includes an `owner` module's contract (the `OWNER` fixture, written under `owner/`) and adds the given `<module>/<file>` texts. Each root is tracked in `roots` and removed in `afterEach`.
- **Fixtures**:
  - `OWNER`: the owner's contract, with `Kind` (an enum carrying `x-enum-from`) and `Notice` (a `oneOf`).
  - `VARIANT`: a `ShopNotice` schema.
  - `FRAGMENT`: a shop-like fragment file for the `owner` module, with `x-extends` for `Kind` and `Notice`.
  - `bundle()`: a stub `OpenApiDocument` with an open enum and a discriminated union.
  - `partsBundle()`: a stub bundle for the property-extension tests, with `Answer`, `AnswerA` and `AnswerB`.
- **Helpers**: `fragmentsOf(text)` loads a single fragment file from a scratch `shop` module. `run(text, document)` applies `withUnionExtensions` and returns the schemas. `partB` returns the bundle's `AnswerB` part.
- **`describe('extensionFragments')`**:
  - Finds only fragment files named `openapi.<owner>.yaml` that carry `x-extends`, and skips other `openapi.*` files.
  - Refuses empty or comment-only fragments.
  - Refuses a malformed `x-extends`, an owner module with no contract, and an `x-extends` naming a schema the owner doesn't declare.
- **`describe('enumSourcesOf')`**: joins values several fragments append to the same schema, in fragment order.
- **`describe('checkExtensions')`**: accepts a target that declares `x-enum-from` or a `oneOf`. It refuses a missing target, or a target that is neither.
- **`describe('withExtensionSchemas')`**:
  - Adds each fragment schema to the root as a `$ref` to its staged file under `../../src/modules/...`.
  - Returns the root unchanged when there are no fragments.
  - Refuses a name the root already declares.
- **`describe('withUnionExtensions')`**:
  - Appends variants to `oneOf`.
  - Maps each variant under its discriminator value, read from the union's own `propertyName`.
  - Moves the fragment's schemas to the end of the schema list.
  - Leaves enum keys alone.
  - Refuses an undeclared variant, a variant with no discriminator value, and a discriminator value that two variants share.
  - Ignores a target with no `oneOf`.
- **`describe('withPropertyExtensions')`**: covers property extensions via `x-properties-from` and part schemas. The visible portion of this suite is cut off, so see the file for its cases.

## Relationships
- Imports `checkExtensions`, `enumSourcesOf`, `extensionFragments`, `withExtensionSchemas`, `withPropertyExtensions` and `withUnionExtensions` from `scripts/contracts/openapi-extensions.ts`, the module under test.
- Imports the `OpenApiDocument` type from `scripts/contracts/openapi-document.ts` and uses it to type the stub bundles.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build partial documents and to cast them for mutation.
- `scripts/contracts/build-bundles.ts` is not imported here.

## Notes
- Fragment files are named `openapi.<owner>.yaml`, so the filename identifies the owner module. Other `openapi.*` files are ignored unless they carry `x-extends`.
- The union step does not touch enum keys. The tests describe those as the enum fill's responsibility, driven by `x-enum-from`.
- `withExtensionSchemas` takes an optional modules root as its third argument. The tests pass it when they need the staged `$ref` path.
