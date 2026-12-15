---
source: scripts/contracts/generate-request-content-types.ts
source_sha256: 36e18853ba3c28becf4d14453060c83ec5ee70638538d3b50a332514bf4ff7ae
context_sha256: 527e4c7591cbd5374ba0ea846a989dbd80aa0837865354c4e64025322e1a7b67
generated_at: 2026-12-14T10:01:14.856443+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-request-content-types.ts

## Purpose
A `tsx` script that reads the bundled `openapi.yaml` and generates two TypeScript files under `api.generated/`. One is a request media-type table that the 415 content-type guard uses to refuse bodies in undeclared types. The other is a route table that the 405 handler uses to answer a known path called with the wrong method with 405 + `Allow`, not 404. Only the backend uses it. The frontend has no server to guard.

## Key elements
- `INPUT` / `OUTPUT`: `INPUT` is the resolved `openapi.yaml` at the repo root. `OUTPUT` is the content-types file path taken from `--out`. The routes file is written next to it, in the same folder.
- `document`: the parsed contract, from `parseOpenApi`.
- `compileTemplate(template)`: turns a contract path such as `/products/{id}/restore` into the text of a case-insensitive, anchored regex literal. Each `{param}` becomes `[^/]+`, which also works for params inside a segment. Regex metacharacters in the static text are escaped. It returns `{ literal, parameterCount }`.
- `renderRows()`: builds the `REQUEST_CONTENT_TYPES` rows, one per write operation (`WRITE_METHODS`) found in the contract. Each row has the method, pattern, parameter count and the media types from `requestBody.content`. A write with no `requestBody` gets `types: []`, so any body is refused.
- `renderRouteRows()`: builds the `OPERATION_ROUTES` rows, one per path. Each row has the pattern, parameter count, the owning `x-module` (or `null`), the declared methods, and `securityOpenMethods` (methods with `security: []`).
- `output` / `routesOutput`: the full text of the two generated files, including the `OperationRoute` and `RequestContentType` interfaces and a "DO NOT EDIT" header.
- The final two `writeOrCheck` calls write both files, or compare them with disk under `--check`.

## Relationships
- `scripts/cli.ts`: `requiredPath('out', REPO_ROOT)` reads the `--out` argument.
- `scripts/contracts/generated-file.ts`: `writeOrCheck` writes each file. Under `--check` it writes nothing and exits 1 on a mismatch.
- `scripts/contracts/openapi-document.ts`: provides `parseOpenApi`, `HTTP_METHODS`, `WRITE_METHODS` and `securityOpenMethods`.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used to locate the contract file and to resolve `--out`.
- `tests/cross-cutting/contract-error-declarations.test.ts`: a graph neighbor. The file's content shows no direct interaction with it.

## Notes
- Rows are sorted by fewest path parameters, then by key or route. A static segment such as `/products/search` is therefore tried before `/products/{id}`, and regeneration gives a stable diff.
- Matching is case-insensitive because Express routing is, so `/Account` reaches the `/account` routes.
- The regexes are emitted as literals so the guard compiles nothing at boot.
- The content-types table covers only write methods (POST, PUT, PATCH, DELETE). The routes table covers every method in `HTTP_METHODS`.
- The script is run through `npm run gen:api`.
- The script does its work at module load. It parses the contract and writes files on import, with no exported API.
