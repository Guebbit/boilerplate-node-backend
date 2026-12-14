---
source: tests/contract/request-sources.test.ts
source_sha256: a862c270315dd65b287ee470fe8ef161383c533031e0940b15e838f1fe39be1e
context_sha256: c8a1e3ea1450a266bf2ceb9999eb99fec4d7eeef960a0ef662810be6ed8263a1
generated_at: 2026-12-14T08:24:58.010750+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/request-sources.test.ts

## Purpose
A contract test that checks every controller reads only the request sources (`params`, `query`, `body`) that its operation in `openapi.yaml` allows. It automates a comparison the request-input docs say was previously done by hand, and it is the home of the "declared sources must be a subset of spec-allowed sources" rule. It does this statically, by parsing source files with regexes, and boots no server. Whether routes and spec list the same operations is left to `route-spec-parity.test.ts`.

## Key elements
- `MountedRoute` – interface for a mounted route: `method`, `expressPath`, `specPath` (OpenAPI `{id}` spelling), and optional `controller` / `controllerFile`. Routes with inline handlers have no controller and are skipped by the sources check, though they still count as mounted.
- `read(relative)` – reads a repo file as UTF-8 relative to `REPO_ROOT`.
- `readMountPrefixes()` – maps router files to their mount prefix. It covers modules listed in `enabledModules` in the generated modules registry (using each module manifest's `basePath`/`routes` pair) plus the system router that the app routes file mounts with `app.use`.
- `readControllerImports(source, routeFile)` – maps controller bindings imported from `./controllers/...` to their file paths.
- `readMountedRoutes()` – scans each router file for `router.<verb>('path', ...)` calls and takes the last imported identifier in the argument list as the controller. Middleware calls such as `routeFlag('hardDelete')` never match.
- `readSurfaceSources()` / `SURFACE_SOURCES` – reads the `SURFACE_SOURCES` table from `src/infrastructure/http/request.ts` as text rather than importing it. The file's comments say an `expect` guards against the table parsing as empty, so a broken regex cannot make the test pass vacuously.
- `SHARED_DECLARATION_FILES` – maps marker `createDeleteController(` to `src/infrastructure/surfaces/create-delete-controller.ts`, so delete controllers inherit the factory's declared sources.
- `readDeclaredSources(controllerFile, seen)` – collects the sources a controller declares from `surface: '...'` literals, from `requireId(...)` calls without an explicit `surface:` (which default to `path`), and recursively from shared factories. A `seen` set guards against cycles.
- `SpecParameter` – a deliberately narrow type for the slice of OpenAPI the test reads. Its `in` field is one of path, query, header or cookie, and it also carries a pointer into `components.parameters`. The rest of the spec handling is not visible in the shown portion.

## Relationships
- `src/infrastructure/http/request.ts` – source of the `RequestInputSource` type (imported as a type only) and of the `SURFACE_SOURCES` table, which is read as text.
- `tests/support/paths.ts` – supplies `REPO_ROOT` (imported as `@tests/paths`) for all file reads.
- `scripts/contracts/asyncapi-bundles.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` – neighbors in the graph. The visible portion of this file shows no direct interaction with either.

## Notes
- The checks are regex-based, so they depend on source spelling: `surface: '<name>'` literals, the `import { x } from './controllers/...'` form, and `basePath: '...', routes: <binding>` in module manifests. If a spelling changes, the scanner can match nothing. The file calls out a tripwire test for `readDeclaredSources` and an `expect` guard on the surface table for this reason.
- Only enabled modules count as mounted. A module folder missing from `enabledModules` is deliberately excluded.
- The direction is one-way: a controller may read fewer sources than the spec allows, but never more.
- The spec is parsed with the `yaml` package.
- The `@see` link points to `docs/understand/request-input.md#known-discrepancies`.
