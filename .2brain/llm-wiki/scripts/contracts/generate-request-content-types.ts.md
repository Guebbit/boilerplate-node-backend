---
source: scripts/contracts/generate-request-content-types.ts
source_sha256: 36e18853ba3c28becf4d14453060c83ec5ee70638538d3b50a332514bf4ff7ae
context_sha256: 527e4c7591cbd5374ba0ea846a989dbd80aa0837865354c4e64025322e1a7b67
generated_at: 2026-12-24T23:20:26.385351+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-request-content-types.ts

## Purpose
A `tsx` script that reads the bundled `openapi.yaml` and generates two backend-only TypeScript files under `api.generated/`: a request media-type table (`REQUEST_CONTENT_TYPES`) and a path/method table (`OPERATION_ROUTES`). The generated tables back a 415 content-type guard and a 405 method-not-allowed handler. Each row carries its path matcher as a precompiled regex literal, so nothing is compiled at boot. It is run as part of `npm run gen:api`.

Usage: `tsx scripts/contracts/generate-request-content-types.ts --out <path> [--check]`. `--out` names the content-types file. The routes file is written in the same folder.

## Key elements
- `INPUT` / `OUTPUT` / `document`: `INPUT` is `openapi.yaml` at the repo root. `OUTPUT` comes from `--out`. `document` is the parsed contract.
- `compileTemplate(template)`: turns a contract path such as `/products/{id}/restore` into a case-insensitive regex literal (`/^\/products\/[^/]+\/restore$/i`). It returns `{ literal, parameterCount }`. It splits on `{param}` so a parameter can sit inside a segment, and it escapes the text between the parameters.
- `renderRows()`: builds one row per write operation (`WRITE_METHODS`) as `{ method, pattern, parameterCount, types }`. `types` holds the keys of `requestBody.content`. A write operation with no body gets `types: []`, so any body is refused.
- `renderRouteRows()`: builds one row per path as `{ pattern, parameterCount, module, methods, securityOpenMethods }`. `module` comes from the first `x-module` found on the path's operations, or `null` if there is none. `securityOpenMethods` comes from `securityOpenMethods(operations)`.
- `output` / `routesOutput`: the full text of the two generated files. They include the `RequestContentType` and `OperationRoute` interfaces and the `REQUEST_CONTENT_TYPES` and `OPERATION_ROUTES` constants.
- Final two `writeOrCheck` calls: write both files, or compare them with what is on disk under `--check`. The routes file is named `operation-routes.ts`.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath('out', REPO_ROOT)` to resolve the `--out` argument.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which writes the file or, under `--check`, compares it and exits 1 on a mismatch.
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, `HTTP_METHODS`, `WRITE_METHODS` and `securityOpenMethods`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`.
- `tests/cross-cutting/contract-error-declarations.test.ts`: listed as a graph neighbor. The file content shows no direct interaction with it.

## Notes
- Both tables are sorted by fewest path parameters first, then by key or route. A static segment such as `/products/search` is therefore tried before `/products/{id}`, and regeneration gives a stable diff.
- Matching is case-insensitive because Express routing is.
- The script has top-level side effects: it reads the contract and writes files on import, with no exported API.
- `renderRows` lists only write methods, so GET operations never appear in the content-types table.
- The frontend is not covered. `npm run gen:api` rebuilds `api.generated/` from scratch, and the generated files are marked DO NOT EDIT.
