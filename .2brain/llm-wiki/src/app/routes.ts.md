---
source: src/app/routes.ts
source_sha256: 38d15fbaeb5bd3ed3b14c0584f05c67e53386b9630563d4fa046292a07faab45
context_sha256: 78ec0816c67d3af141891f5bc714566526abc7190349e0561bca5205996becd0
generated_at: 2026-12-14T10:27:20.219184+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/routes.ts

## Purpose
Installs all HTTP routing on the Express app. Modules mount themselves: this file iterates `enabledModules` and mounts each module's declared `basePath` and router, without knowing any domain names. It also sets the default cache header, mounts the system and config routes, installs 405 handling, and ends with the 404 catch-all.

## Key elements
- `installRoutes(app: Express): void` is the only export. It registers middleware and routes in a fixed order:
  1. A default `Cache-Control: no-store` header on every response.
  2. `methodNotAllowed(OPERATION_ROUTES, servedModuleNames, true)`, which runs before the routers.
  3. For each enabled module, `app.use(basePath, routes)` for every entry in its `mounts` (a module with no mounts is skipped).
  4. `systemRoutes` and `configRoutes`, both mounted at `/`.
  5. A second `methodNotAllowed(OPERATION_ROUTES, servedModuleNames)` call, without the third argument.
  6. A 404 handler that calls `rejectResponse(response, 404)`.

## Relationships
- `src/modules.ts`: provides `enabledModules` (each with `mounts` of `basePath` and `routes`) and `servedModuleNames`.
- `src/app/system-routes.ts`: its `router` is mounted at `/` (the root ping).
- `src/app/config-routes.ts`: its `router` is mounted at `/` (`GET /config`).
- `src/infrastructure/http/middlewares/method-not-allowed.ts`: the `methodNotAllowed` middleware that answers 405 with an `Allow` header for contract paths. It is used twice.
- `src/infrastructure/http/response.ts`: `rejectResponse` produces the 404 response.
- `@api/operation-routes`: provides `OPERATION_ROUTES`, the contract that `methodNotAllowed` checks against.
- `src/app.ts`: presumably calls `installRoutes`. The call is not visible in this file. The comments mention sibling installers (`installSecurity`, `installStatic`, error handling), so order matters.
- `package.json`: no direct interaction is visible in this file.

## Notes
- **Ordering matters.** The 404 catch-all must be registered last. It lives in this install rather than in error handling so that a later mount can't end up behind it and become unreachable.
- **Cache default.** `no-store` is set as a bare header rather than via the `noStore` middleware. That middleware marks the response, and `setCache` refuses a route carrying the mark. Routes that cache (`setCache`, `privateNoCache`) overwrite the header. It is set here rather than in `installSecurity` because `installStatic` runs between the two, and an earlier header would strip the long cache from static images.
- **Two 405 passes.** The first, with the third argument `true`, runs before the routers. It handles contract paths shadowed by a more specific template (e.g. `/notes/search`, `/locales/apps`) that would otherwise reach the templated handler and return 404. The second runs after the mounts and only counts modules served by this build as known paths. Anything unmatched falls through to the 404.
- A module without `mounts` is skipped silently. `site` is cited as an example, with no URL of its own.
