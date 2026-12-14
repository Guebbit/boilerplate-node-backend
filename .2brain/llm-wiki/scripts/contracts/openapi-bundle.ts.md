---
source: scripts/contracts/openapi-bundle.ts
source_sha256: fc3d75ceb70f3622c54fa4da279fd6afb4a7cac16769dde72e6172917e4df9b7
context_sha256: 1f90e8e2005e24a3525fc4ccefe8ff89147a159f43c876e9dc217baeb0d4ea8f
generated_at: 2026-12-14T07:12:50.474454+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-bundle.ts

## Purpose
Builds the committed REST contract `openapi.yaml` from one standalone OpenAPI document per module (`src/modules/<name>/openapi.yaml`) plus a shared root (`shared/contracts/openapi.root.yaml`). It uses `redocly bundle` rather than concatenation. The bundle is parsed once, each ordered step in `bundleSteps` mutates that single object, and it is stringified once. A step is `(document) => void` and never edits text.

## Key elements
- **`MODULE_SECTIONS`**: module folders that ship an `openapi.yaml`, discovered from disk via `modulesWith` and sorted alphabetically.
- **`SECTION_ORDER` / `SectionName`**: `'system'` followed by the modules. `system` has no folder because `GET /` lives in the root document. It still counts as a section for anything that groups paths by owner, such as the client collections.
- **`moduleSpec(section)`**: path to a module's `openapi.yaml`.
- **`sectionPaths(section)`**: the paths a section declares. `system` reads them from the root fragment. Modules are scanned textually with the `PATH_LINE` regex, because ownership depends on which file a path is written in.
- **`withAppLevelResponses`** (`Step`): merges the root's `x-app-level-responses` into every operation.
  - It never overwrites a response the operation already declares.
  - `appliesTo` of `all`, a declared `requestBody`, or `requestBodyOrBodyless` (any write method) decides where each entry applies.
  - It throws if the root declares none, and deletes the key once spent.
- **`withVersionedResources`** (`Step`): applies each path item's `x-versioned: [methods]` marker.
  - `get` gets an `ETag` header.
  - `put`, `patch` and `delete` get an `If-Match` parameter and a `412` response.
  - `post` gets `ETag` and `Content-Location` on its 2xx responses.
  - `patch` is documented as also getting `ETag` on its `200`.
  - It throws for undeclared methods or `$ref` responses, since a sibling of `$ref` is ignored.
  - The marker stays in the published contract.
- **Helpers**: `withDefaults`, `appliesToOperation`, `withEtagHeader`, `withAnswerHeaders` and `withIfMatch` are module-private.

## Relationships
- **`root-assembly`**: `assembleRoot` and `readModuleFragments` add every module's paths and tags to the root before redocly runs, so adding or removing a module needs no central edit.
- **`openapi-document`**: supplies the types (`Step`, `OpenApiDocument`, `Operation`, `AppLevelResponse` and others), `parseOpenApi`, `operationsOf`, `isHttpMethod` and `WRITE_METHODS`.
- **`fragments`**: `readOpenApiFragment` reads the root spec for `rootPaths`.
- **`bundle-kinds`**: provides the `CompiledBundle` type.
- **Step modules**: the file imports these for the bundle pipeline. Their step wiring falls outside the visible portion.
  - `cookie-auth`: `withCookieAuth`
  - `permission-security`: `withPermissionErrorCodes`
  - `image-upload-encoding`: `withImageUploadEncoding`
  - `fill-enum`: `withFilledEnums`
  - `openapi-extensions`: `checkExtensions`, `enumSourcesOf`, `extensionFragments`, `withExtensionSchemas`, `withPropertyExtensions`, `withUnionExtensions`
  - `response-headers`: `withAppLevelHeaders`, `withIdempotentReplay`
  - `personal-data-assembly`: `stageExportSchema`
  - `prune-unused`: `pruneUnused`
  - `asyncapi-webhook-events`: `webhookEventNames`
- **`../modules-on-disk`**: provides `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`.
- **`bundle-registry`** and **`client-collections-bundle`**: listed neighbours. The visible code shows no direct interaction. The `SECTION_ORDER` comment says the client collections show a System folder.

## Notes
- Steps run on the bundled document, where `$ref`s are resolved and each operation appears once. They do not run on individual fragments.
- Responses are only added where absent, so deliberate per-route answers such as a custom `429` survive.
- `x-app-level-responses` is removed from the output because it only instructs this script. `x-versioned` is kept because contract tests read it.
- Modules must not assume a neighbour's text is concatenated above them. Anything shared across modules belongs in `openapi.root.yaml` and is reached by `$ref`.
