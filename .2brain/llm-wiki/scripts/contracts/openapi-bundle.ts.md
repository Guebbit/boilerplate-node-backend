---
source: scripts/contracts/openapi-bundle.ts
source_sha256: cb26b1e97125560ba4c199afe8f758624b530add38723999eedb298bec1acd16
context_sha256: a48a56acb7c8ae38c6e16fb0a89c8dfa00b8c22873bbaa12f02e03aa166e7d1b
generated_at: 2026-12-29T05:05:13.973694+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/openapi-bundle.ts

## Purpose

Compiles the REST contract (`openapi.yaml`) from one standalone OpenAPI document per module (`src/modules/<name>/openapi.yaml`) plus a shared root (`shared/contracts/openapi.root.yaml`). Bundling is done by `redocly bundle` rather than by concatenating text. The bundle is parsed once, a list of `bundleSteps` edits that one object in order, and it is stringified once. Each step is `(document) => void` and never touches text.

## Key elements

- `MODULE_SECTIONS`: module folders that ship their own `openapi.yaml`, discovered from disk with `modulesWith`, alphabetical.
- `SECTION_ORDER` / `SectionName`: `'system'` followed by the modules. `system` owns no folder, because `GET /` is declared in the root document.
- `moduleSpec(section)`: path to a module's `openapi.yaml`.
- `sectionPaths(section)`: the paths a section declares, in declaration order. For `system` it parses the root fragment. For a module it reads the file and matches path keys with a textual regex (`PATH_LINE`, four spaces then the path). The regex is textual on purpose, since ownership depends on which file a path is written in.
- `withAppLevelResponses` (Step): merges the root's `x-app-level-responses` into every operation. It never overwrites a response the operation already declares. `appliesTo` is `all`, or `requestBodyOrBodyless`, which adds every write method even when no body is declared. An operation that declares a `requestBody` also gets them. The step throws if the root has no `x-app-level-responses`, and it deletes that key afterwards.
- `withVersionedResources` (Step): applies each path item's `x-versioned: [methods]` marker.
  - Listed `get` and `patch` get an `ETag` header on the inline 200 (via `withEtagHeader`).
  - Listed `post` gets `ETag` and `Content-Location` on every inline 2xx (via `withAnswerHeaders`).
  - Listed `put`, `patch` and `delete` get the `If-Match` parameter and a `412` response (via `withIfMatch`).
  - It throws on a marker that names a method the path item doesn't declare, or one outside those verb sets. It also throws on a `$ref` 200 or 2xx, because a sibling of `$ref` is ignored.
  - The marker stays in the published contract.
- Imports a long list of steps and helpers (see Relationships). The visible part of the file also uses `execFileSync`, `copyFileSync`, `mkdirSync`, `rmSync`, `writeFileSync` and `stringifyYaml`, and defines the `ROOT_SPEC` and `OPENAPI_OUTPUT` paths.

## Relationships

- `./root-assembly` (`assembleRoot`, `readModuleFragments`) adds each module's paths, sign-in schemes and tags to the root from the fragments on disk before redocly runs. This module is imported but is not in the neighbor list.
- `./openapi-document` supplies the document types, `Step`, `parseOpenApi`, `operationsOf`, `isHttpMethod` and `WRITE_METHODS`.
- `./fragments` (`readOpenApiFragment`) reads the root fragment for `rootPaths()`.
- `./bundle-kinds` supplies the `CompiledBundle` type.
- Imported as post-bundle steps or helpers:
  - `./cookie-auth`: `withCookieAuth`
  - `./installed-schemes`: `withInstalledSchemesOnly`
  - `./permission-security`: `withPermissionErrorCodes`
  - `./image-upload-encoding`: `withImageUploadEncoding`
  - `./fill-enum`: `withFilledEnums`
  - `./openapi-extensions`: `checkExtensions`, `enumSourcesOf`, `extensionFragments`, `withExtensionSchemas`, `withPropertyExtensions`, `withUnionExtensions`
  - `./response-headers`: `withAppLevelHeaders`, `withIdempotentReplay`
  - `./personal-data-assembly`: `stageExportSchema`
  - `./prune-unused`: `pruneUnused`
- `./asyncapi-webhook-events` supplies `webhookEventNames`.
- `../modules-on-disk` supplies `REPO_ROOT`, `MODULES_ROOT` and `modulesWith`.
- `bundle-registry.ts` and `client-collections-bundle.ts` are neighbors, but their interaction isn't visible in the shown portion. The header doc and `sectionPaths` comments say the client collections group paths by owner, including a System folder.

## Notes

- Modules must not assume a neighbor's text is concatenated above them. Anything used by two or more modules lives in `openapi.root.yaml` and is reached by `$ref` across the file boundary.
- Adding a module means adding its own `openapi.yaml`, and deleting one is `rm -rf`.
- Steps run on the bundled document because `$ref`s are already resolved there and each operation is reachable exactly once.
- `x-app-level-responses` is removed from the output, but `x-versioned` is kept because the contract tests walk it.
- Further steps and the write-out logic are not covered here.
