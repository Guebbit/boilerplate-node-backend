---
source: src/app/routes.ts
source_sha256: 38d15fbaeb5bd3ed3b14c0584f05c67e53386b9630563d4fa046292a07faab45
context_sha256: 78ec0816c67d3af141891f5bc714566526abc7190349e0561bca5205996becd0
generated_at: 2026-12-14T07:36:57.583960+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/routes.ts

## Purpose
Installs all HTTP routing on the Express app. Modules mount themselves: this file iterates `enabledModules` and mounts each module's declared routers, without naming any domain. It also sets the default cache header, the 405 handling, and the final 404 catch-all.

## Key elements
- `installRoutes(app: Express): void` is the only export. It registers, in order:
  1. A middleware that sets `Cache-Control: no-store` on every response by default.
  2. `methodNotAllowed(OPERATION_ROUTES, servedModuleNames, true)`. This runs before the routers and returns 405 + `Allow` for contract paths shadowed by a more specific template (e.g. `/notes/search`, `/locales/apps`) that are requested with an undeclared method.
  3. One `app.use(basePath, routes)` for each entry in each enabled module's `mounts` (default `[]`).
  4. `systemRoutes` and `configRoutes`, both mounted at `/`.
  5. A second `methodNotAllowed(OPERATION_ROUTES, servedModuleNames)`, which returns 405 for a contract path requested with another method. Anything else falls through.
  6. The 404 handler, which calls `rejectResponse(response, 404)`.

## Relationships
- `../modules` supplies `enabledModules` (each with `mounts` of `{ basePath, routes }`) and `servedModuleNames`. The latter limits which paths count as known to the 405 middleware.
- `./system-routes` (root ping) and `./config-routes` (`GET /config`) are the two explicitly imported routers.
- `@infrastructure/http/middlewares/method-not-allowed` provides `methodNotAllowed`.
- `@infrastructure/http/response` provides `rejectResponse`, used for the 404.
- `@api/operation-routes` provides `OPERATION_ROUTES`, the contract used for 405 decisions.
- `src/app.ts` is a neighbor in the graph. It is presumably where `installRoutes` gets called, but that is not visible in this file.

## Notes
- **Order matters.** The 404 catch-all lives here, not in error handling, so it is always registered after every mount. A later mount would otherwise never be reached.
- **Default `no-store` is set here, not in `installSecurity`.** `installStatic` runs between the two, and an earlier header would strip the long cache from static images. Routes that cache (via `setCache` or `privateNoCache`) overwrite it.
- **The cache default is a bare `setHeader`, not the `noStore` middleware.** `noStore` marks the response, and `setCache` refuses a route that carries the mark.
- **A module with no `mounts` is skipped, not treated as an error.** The `site` module is the example given, and the `access` module has no URL of its own.
- **`basePath` and `routes` are mounted as a pair.** A router with no mount point serves nothing.
