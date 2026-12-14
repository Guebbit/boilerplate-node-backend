---
source: scripts/contracts/generate-request-content-types.ts
generated_at: 2026-12-14T07:11:48.975184+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-request-content-types.ts

## Purpose
A `tsx` script that reads the bundled `openapi.yaml` and generates two files under `api.generated/`: a request media-type table (`REQUEST_CONTENT_TYPES`) and a route table (`OPERATION_ROUTES`, written beside it). The 415 content-type guard and the 405 method-not-allowed handler read these tables at runtime. This lets undeclared body types be refused and wrong-method requests on known paths answer 405 + `Allow` instead of 404. It is backend only. `npm run gen:api` rebuilds the output.

## Key elements
- `INPUT` / `OUTPUT` — `openapi.yaml` at the repo root, and the `--out` path for the content-types file.
- `document` — the contract parsed once at module load with `parseOpenApi`.
- `compileTemplate(template)` — turns a contract path such as `/products/{id}/restore` into a case-insensitive regex literal source (`/^\/products\/[^/]+\/restore$/i`). It escapes regex characters, handles `{param}` inside a segment, and returns `{ literal, parameterCount }`. The literal is emitted as source text, so the guard compiles nothing at boot.
- `renderRows()` — one row per write operation (`WRITE_METHODS`). Each row has `method`, `pattern`, `parameterCount` and `types`, the keys of `requestBody.content`. A write with no `requestBody` gets `types: []`, so any body is refused. Rows are sorted by fewest parameters, then by key.
- `renderRouteRows()` — one row per path. Each row has `pattern`, `parameterCount`, the owning `module` (the first `x-module` found across the path's operations, otherwise `null`), the declared `methods`, and `securityOpenMethods`. Rows are sorted by fewest parameters, then by route.
- `output` / `routesOutput` — the full generated text of each file, including the `RequestContentType` / `OperationRoute` interfaces and the exported constants.
- Final `writeOrCheck` calls — write both files, or under `--check` compare them with disk and exit 1 on a mismatch.

## Relationships
- `scripts/cli.ts` — supplies `requiredPath('out', REPO_ROOT)`, which resolves the `--out` argument.
- `scripts/contracts/generated-file.ts` — supplies `writeOrCheck`, which handles writing and `--check` for both outputs.
- `scripts/contracts/openapi-document.ts` — supplies `parseOpenApi`, `HTTP_METHODS`, `WRITE_METHODS` and `securityOpenMethods`.
- `scripts/modules-on-disk.ts` — supplies `REPO_ROOT`, used to locate `openapi.yaml` and to resolve `--out`.
- `tests/cross-cutting/contract-error-declarations.test.ts` — a graph neighbor, but the file's content shows no direct interaction.

## Notes
- Fewest-parameters-first ordering makes static segments (`/products/search`) match before `/products/{id}`. Ties are broken by key so regeneration gives stable diffs.
- Matching is case-insensitive because Express routing is.
- The routes file is always written into the same folder as `--out`, under a fixed filename.
- The script runs on import: it reads the contract and writes files at module load, with no exported API.
