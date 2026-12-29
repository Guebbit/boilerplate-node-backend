---
source: scripts/contracts/openapi-bundle.ts
source_sha256: cb26b1e97125560ba4c199afe8f758624b530add38723999eedb298bec1acd16
context_sha256: a48a56acb7c8ae38c6e16fb0a89c8dfa00b8c22873bbaa12f02e03aa166e7d1b
generated_at: 2026-12-29T05:51:50.681506+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-bundle.ts

## Purpose
Compiles the REST contract, `openapi.yaml`, from one standalone OpenAPI document per module plus a shared root document (`shared/contracts/openapi.root.yaml`). It runs `redocly bundle` instead of concatenating text. The bundle is parsed once, each step in `bundleSteps` edits that one object in order, and the result is stringified once. Steps are `(document) => void` functions and never touch text. Before redocly runs, each module's paths, sign-in schemes and tags are added to the root from the fragments on disk (`assembleRoot`). Adding a module means adding its own `openapi.yaml`, and deleting one means `rm -rf`.

## Key elements
- `MODULE_SECTIONS`: module folders that ship an `openapi.yaml`, discovered from disk via `modulesWith(MODULES_ROOT, 'openapi.yaml')`, in alphabetical order.
- `SECTION_ORDER` / `SectionName`: `'system'` followed by the modules. `system` owns no folder, because `GET /` is declared in the root document.
- `moduleSpec(section)`: path to `src/modules/<section>/openapi.yaml`.
- `sectionPaths(section)`: the paths a section declares, in declaration order. For `system` it parses the root. For modules it scans the file text with the `PATH_LINE` regex (four-space-indented path keys). The scan is textual on purpose, because ownership depends on which file a path is written in.
- `withAppLevelResponses` (Step): merges the root's `x-app-level-responses` into every operation as `$ref`s to `#/components/responses/*`.
  - It never overwrites a response the operation already declares.
  - `appliesTo` is `'all'`, or the operation has a `requestBody`, or it is `'requestBodyOrBodyless'` and the method is a write.
  - It throws if the root has no `x-app-level-responses`.
  - It deletes the key afterwards.
- `withVersionedResources` (Step): applies each path item's `x-versioned: [methods]` marker.
  - Listed `get` operations and `patch` `200`s get an `ETag` header.
  - A listed `post` gets `ETag` and `Content-Location` on every inline 2xx.
  - Listed `put`, `patch` and `delete` get the `IfMatchHeader` parameter and a `412` `PreconditionFailed` response.
  - It throws if a marker names a method the path item doesn't declare, or one that isn't a read, a write or a post.
  - The marker stays in the published contract.
- Internal helpers `withDefaults`, `appliesToOperation`, `withEtagHeader`, `withAnswerHeaders` and `withIfMatch`. `withEtagHeader` and `withAnswerHeaders` throw when the target response is a `$ref`, because a sibling of `$ref` is ignored.
- Private constants `ROOT_SPEC` and `OPENAPI_OUTPUT` (the committed `openapi.yaml` at the repo root).

## Relationships
- Imports step functions from sibling modules: `withCookieAuth` (`cookie-auth`), `withInstalledSchemesOnly` (`installed-schemes`), `withPermissionErrorCodes` (`permission-security`), `withImageUploadEncoding` (`image-upload-encoding`), `withFilledEnums` (`fill-enum`), `withAppLevelHeaders` and `withIdempotentReplay` (`response-headers`), `stageExportSchema` (`personal-data-assembly`) and `pruneUnused` (`prune-unused`).
- `openapi-extensions` supplies `checkExtensions`, `enumSourcesOf`, `extensionFragments`, `withExtensionSchemas`, `withPropertyExtensions` and `withUnionExtensions`.
- `asyncapi-webhook-events` supplies `webhookEventNames`.
- `openapi-document` supplies the document and step types and helpers (`Step`, `OpenApiDocument`, `Operation`, `operationsOf`, `parseOpenApi`, `isHttpMethod`, `WRITE_METHODS`).
- `fragments` supplies `readOpenApiFragment`, used to read the root paths.
- `bundle-kinds` supplies the `CompiledBundle` type.
- `root-assembly` supplies `assembleRoot` and `readModuleFragments`.
- `../modules-on-disk` supplies `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`.
- `bundle-registry` and `client-collections-bundle` are listed as graph neighbors. The visible part of the file doesn't show how it uses them. `SECTION_ORDER` and `sectionPaths` look aimed at consumers that group paths by owner, such as the client collections, which show a System folder.

## Notes
- Both `withAppLevelResponses` and `withVersionedResources` run on the bundled document, after `$ref`s are resolved, so each operation is reachable exactly once.
- `x-app-level-responses` is removed from the output, but `x-versioned` is kept because the contract tests walk it.
- Anything used by two or more modules belongs in `openapi.root.yaml` and is reached by `$ref` across the file boundary.
- Design rationale is in `docs/build/contract-fragmentation.md`.
