---
source: tests/cross-cutting/upload-limiter-routes.test.ts
generated_at: 2026-12-14T08:34:11.690266+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/upload-limiter-routes.test.ts

## Purpose
A cross-cutting Jest sweep that asserts every route using `upload.image` also mounts the shared `uploads` rate limiter, and mounts it earlier in the guard chain. The limiter has to run before multer buffers the body, or a refused client has already cost the disk and image-pipeline work the budget is meant to ration. The test reads the mounted route table, so a new upload route is covered as soon as its module is enabled. The header comment says a sweep is used instead of per-module checks because the limiter is a route argument that Stryker can't mutate, and per-module copies would each need reseeding when the template changes.

## Key elements
- **`uploadRoutes()`**: walks `ROUTED_MODULES`, calls `effectiveRouteTable(router)` for each module, and gets each route's guards with `guardsOn(router, "METHOD path")`. It keeps only routes whose guards include `upload.image`. Each entry is `["<module> <METHOD> <path>", guards]`.
- **`jest.mock(...)` calls**: replace the `cache`, `route-flag`, `upload` and `rate-limit` middleware modules with `cacheMock()`, `routeFlagMock()`, `storageMock()` and `securityMock()` from `@tests/routes`. They are loaded lazily through `jest.requireActual`.
- **"finds upload routes to check"**: a guard against a vacuous pass. It requires at least one upload route, so the sweep can't go green if the walker stops finding uploads.
- **`it.each(uploadRoutes())`**: for each upload route, expects `uploads` to be present in the guards and its index to be lower than that of `upload.image`.

## Relationships
- **`tests/support/routed-modules.ts`** (imported as `@tests/routed-modules`): provides `ROUTED_MODULES`, the name-to-router map the sweep iterates.
- **`tests/support/routes.ts`** (imported as `@tests/routes`): provides `effectiveRouteTable` and `guardsOn` for route and guard introspection. It also provides the four middleware mock factories (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`) that the `jest.mock` calls use.

## Notes
- Guards are identified by name strings (`'uploads'`, `'upload.image'`), which presumably come from the mocked middleware. The test depends on the mocks reporting those names.
- `uploadRoutes()` is evaluated at collection time, because `it.each` needs the table up front.
