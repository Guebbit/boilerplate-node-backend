---
source: scripts/contracts/openapi-bundle.ts
source_sha256: fc3d75ceb70f3622c54fa4da279fd6afb4a7cac16769dde72e6172917e4df9b7
context_sha256: 1f90e8e2005e24a3525fc4ccefe8ff89147a159f43c876e9dc217baeb0d4ea8f
generated_at: 2026-12-14T10:02:24.570196+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-bundle.ts

## Purpose
Compiles the REST contract `openapi.yaml` from one standalone OpenAPI document per module (`src/modules/<name>/openapi.yaml`) plus a shared root (`shared/contracts/openapi.root.yaml`). It uses `redocly bundle` rather than text concatenation. The bundle is parsed once, a list of `bundleSteps` edits that single object in order (each step is `(document) => void`), and it is stringified once. Module paths and tags are added to the root from the fragments on disk before redocly runs, so adding a module means adding its own `openapi.yaml`, and removing one means deleting its folder.

## Key elements
- `MODULE_SECTIONS`: module folders that ship an `openapi.yaml`, discovered from disk (via `modulesWith`), alphabetical.
- `SECTION_ORDER` / `SectionName`: `'system'` plus the modules. `system` owns no folder because `GET /` is declared in the root document.
- `moduleSpec(section)`: path to a module's `openapi.yaml`.
- `sectionPaths(section)`: the paths a section declares. For modules it matches path keys textually with a regex (four-space indent). For `system` it reads the root fragment's `paths`.
- `withAppLevelResponses`: a `Step` that merges the root's `x-app-level-responses` into every operation, then deletes that key from the published document.
  - It never overwrites a response an operation already declares.
  - `appliesTo` of `all` always applies. Otherwise the response applies when the operation has a `requestBody`, or, for `requestBodyOrBodyless`, when the method is a write.
  - It throws if the root declares no `x-app-level-responses`.
- `withVersionedResources`: a `Step` that applies each path item's `x-versioned: [methods]` marker.
  - `get`: adds an `ETag` header to the inline `200`.
  - `post`: adds `ETag` and `Content-Location` to every inline 2xx.
  - `put`/`patch`/`delete`: adds the `IfMatchHeader` parameter and a `412` `PreconditionFailed` response.
  - Per its doc comment, `patch` `200`s also get `ETag`.
  - It throws if a marker names an undeclared method, or if the target response is a `$ref` (a sibling of `$ref` is ignored) or missing.
  - The `x-versioned` marker stays in the published contract because contract tests walk it.
- Internal helpers: `withEtagHeader`, `withAnswerHeaders`, `withIfMatch`, `withDefaults`, `appliesToOperation`.

## Relationships
- Imports `execFileSync`, `copyFileSync`, `mkdirSync`, `rmSync` and the file read/write functions, plus `yaml`'s `stringify`. This points to the redocly run and the output writing, which sit beyond the visible part of the file.
- `root-assembly`: `assembleRoot` and `readModuleFragments` inject the module paths and tags into the root before redocly runs.
- `openapi-document`: supplies the shared types (`Step`, `Operation`, `OpenApiDocument`, `AppLevelResponse`, …) and helpers (`operationsOf`, `isHttpMethod`, `parseOpenApi`, `WRITE_METHODS`) that the steps build on.
- `fragments`: `readOpenApiFragment` reads the root spec for `rootPaths`.
- `bundle-kinds`: provides the `CompiledBundle` type.
- Step modules imported for the bundle pipeline:
  - `cookie-auth`: `withCookieAuth`
  - `permission-security`: `withPermissionErrorCodes`
  - `image-upload-encoding`: `withImageUploadEncoding`
  - `fill-enum`: `withFilledEnums`
  - `openapi-extensions`: `checkExtensions`, `enumSourcesOf`, `extensionFragments`, `withExtensionSchemas`, `withPropertyExtensions`, `withUnionExtensions`
  - `response-headers`: `withAppLevelHeaders`, `withIdempotentReplay`
  - `personal-data-assembly`: `stageExportSchema`
  - `prune-unused`: `pruneUnused`
- `asyncapi-webhook-events`: `webhookEventNames` is imported.
- `../modules-on-disk`: supplies `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`.
- `bundle-registry` and `client-collections-bundle` are graph neighbors. The visible code does not show how they interact with this file. The `sectionPaths` doc comment says it is asked on every collection regeneration, which points to the client collections as a consumer.

## Notes
- Steps run on the bundled document, not on fragments, because `$ref`s are already resolved and each operation is reachable exactly once.
- Everything shared between modules belongs in `openapi.root.yaml` and is reached by `$ref` across files. A module must never assume a neighbour's text sits above it.
- `sectionPaths` is deliberately textual. Ownership of a URL is a property of which file the path is written in, not of the parsed document.
