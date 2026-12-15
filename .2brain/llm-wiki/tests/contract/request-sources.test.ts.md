---
source: tests/contract/request-sources.test.ts
source_sha256: 35af1b9abad6de297ba9de4d345c45a8e0a6e188a652aedac10d223a200e1b66
context_sha256: c8a1e3ea1450a266bf2ceb9999eb99fec4d7eeef960a0ef662810be6ed8263a1
generated_at: 2026-12-14T12:50:56.132842+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/request-sources.test.ts

## Purpose
A contract test that checks every controller reads only the request sources (`params`, `query`, `body`) that its own `openapi.yaml` operation allows. It automates a comparison that was previously done by hand (see `docs/understand/request-input.md#known-discrepancies`). The check is a subset one: the sources a controller declares via `readInput` must be a subset of what the spec permits. The converse is not asserted. The mapping is recovered statically by regex-scanning source files, and no server is booted.

## Key elements
- `MountedRoute` (interface): a mounted route with `method`, `expressPath`, `specPath` (OpenAPI `{id}` spelling), and optional `controller` and `controllerFile`. Inline handlers have no controller. They count as mounted but are skipped by the sources check.
- `read(relative)`: reads a repo file as text, relative to `REPO_ROOT`.
- `readMountPrefixes()`: maps each router file to its mount prefix.
  - Modules come from `src/modules.ts`. Only those listed in `enabledModules` count.
  - Each module's `module.ts` supplies `basePath` and the router binding.
  - It also reads the one system router that `src/app/routes.ts` mounts with `app.use`.
- `readControllerImports(source, routeFile)`: maps controller bindings imported from `./controllers/...` to their file paths.
- `readMountedRoutes()`: scans `router.<verb>(...)` calls in each router file. It takes the last imported identifier in the argument list as the controller, so middleware calls such as `routeFlag('hardDelete')` never win. It builds the Express and spec paths.
- `readSurfaceSources()` / `SURFACE_SOURCES`: parses the `SURFACE_SOURCES` table out of `src/infrastructure/http/request.ts` as text, not by import. The result maps a surface name to its sources. It asserts that the table parsed to something non-empty.
- `SHARED_DECLARATION_FILES`: maps the marker `createDeleteController(` to `src/infrastructure/surfaces/create-delete-controller.ts`, so declarations made by the shared factory are followed.
- `readDeclaredSources(controllerFile, seen)`: collects the sources a controller declares.
  - It matches `surface: '<name>'` literals.
  - It counts `requireId(...)` calls without an explicit `surface:` as `path`.
  - It follows shared factories, using `seen` to guard against cycles.
- `SpecParameter` (interface): a narrow slice of OpenAPI parameter fields (starting with `in`, the location: `path`, `query`, `header` or `cookie`). The file is cut off partway through this interface in the provided content.

## Relationships
- `src/infrastructure/http/request.ts`: provides the `RequestInputSource` type, which is imported as a type only. Its `SURFACE_SOURCES` literal is read as text, so the module is never loaded. The test avoids importing it because that would pull in express, mongoose and i18next.
- `tests/support/paths.ts`: supplies `REPO_ROOT`, which is imported as `@tests/paths`.
- `scripts/contracts/asyncapi-bundles.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts`: graph neighbors. Nothing visible in the provided portion of this file uses them.

## Notes
- The scanning relies on regexes that fail quietly. If one stops matching, the check could pass vacuously. The file therefore guards against this: it asserts that the surface table is non-empty, and the comments mention a tripwire test asserting that declarations are still found at all.
- A module folder that exists but is absent from `enabledModules` is intentionally treated as unmounted.
- A route without `surface:` in a plain `readInput` call is not treated specially here. Only `requireId` defaults to `path`.
- Routers must import controllers relatively from `./controllers/<name>`. Other import forms are not resolved.
- Whether routes and the spec list the same operations is checked by a separate test, `route-spec-parity.test.ts`. This file covers only sources.
