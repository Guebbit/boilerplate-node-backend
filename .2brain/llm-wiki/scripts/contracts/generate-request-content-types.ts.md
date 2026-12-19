---
source: scripts/contracts/generate-request-content-types.ts
generated_at: 2026-12-19T04:28:21.366087+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-request-content-types.ts

## Purpose
A `tsx` script that reads the bundled `openapi.yaml` and generates two backend-only files. The script creates both files itself. They are generated output, not hand-written sources. `--out` names the content-types file, which the header places under `api.generated/`. The routes file, `operation-routes.ts`, is written into the same folder.

The first file is a request media-type table. The 415 guard in `src/infrastructure/http/middlewares/content-type.ts` reads it, so a body in an undeclared type is refused instead of arriving as an empty `{}`. The second file, `operation-routes.ts`, is a per-path method table. The 405 handler in `src/infrastructure/http/middlewares/method-not-allowed.ts` reads it, so a known path called with the wrong method gets 405 plus `Allow`, not a 404.

Usage: `tsx scripts/contracts/generate-request-content-types.ts --out <path> [--check]`

## Key elements
- `INPUT` / `OUTPUT`: `INPUT` is `<REPO_ROOT>/openapi.yaml`. `OUTPUT` comes from the required `--out` flag.
- `document`: the parsed contract, from `parseOpenApi`.
- `compileTemplate(template)`: turns a contract path such as `/products/{id}/restore` into regex-literal source text. The literal is case-insensitive (`/^...$/i`), to match Express routing. Each `{param}` becomes `[^/]+`, and the other text is escaped. It returns `{ literal, parameterCount }`.
- `renderRows()`: builds one row per write operation (`WRITE_METHODS`) as `{ method, pattern, parameterCount, types }`. `types` holds the keys of the request body's `content`. A write operation with no body gets `types: []`, so any body is refused.
- `renderRouteRows()`: builds one row per path as `{ pattern, parameterCount, module, methods, securityOpenMethods }`. `module` is the first `x-module` found across the path's operations, or `null`. `securityOpenMethods` comes from `securityOpenMethods(operations)` and lists the methods declared with `security: []`.
- `output` / `routesOutput`: the full text of the two generated files. They export `REQUEST_CONTENT_TYPES` (type `RequestContentType`) and `OPERATION_ROUTES` (type `OperationRoute`).
- The last two lines call `writeOrCheck` for both files.

## Relationships
- `scripts/cli.ts`: supplies `requiredPath('out', REPO_ROOT)`, which resolves `--out`.
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which writes each file or, under `--check`, compares it with what is on disk and exits 1 on a mismatch.
- `scripts/contracts/openapi-document.ts`: supplies `parseOpenApi`, `HTTP_METHODS`, `WRITE_METHODS` and `securityOpenMethods`.
- `scripts/modules-on-disk.ts`: supplies `REPO_ROOT`.
- `tests/cross-cutting/contract-error-declarations.test.ts`: listed as a graph neighbor. The file's content shows no direct interaction with it.

## Notes
- Rows in both tables are sorted by fewest path parameters first, then by key or route. Static segments such as `/products/search` are therefore tried before `/products/{id}`, and regeneration gives stable diffs.
- Because matchers are emitted as regex literals, the guards compile nothing at boot.
- A `{param}` can sit inside a segment (for example `products-{page}.xml`). `compileTemplate` handles this by splitting on the placeholder.
- The content-types table covers only `WRITE_METHODS`, which the header lists as POST, PUT, PATCH and DELETE. The routes table covers every method in `HTTP_METHODS`.
- Both outputs carry a "DO NOT EDIT" header. `npm run gen:api` rebuilds them from scratch.
