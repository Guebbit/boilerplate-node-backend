---
source: tests/cross-cutting/upload-limiter-routes.test.ts
source_sha256: cffbf6f0ea5186148c4cf1801ca88abfed3cedd4a414d237569fba6c2590c81d
context_sha256: 65266b83fc7a7ad654d351b80911830ccf1e83cd72aee0a1d9ce41d5c6f72d3a
generated_at: 2026-12-19T04:42:49.240912+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/upload-limiter-routes.test.ts

## Purpose
A cross-cutting Jest test that enforces one app-wide rule. Every route that reads an upload (guard `upload.image`) must mount the shared `uploads` rate-limit guard before it. The limiter has to run before multer buffers the body. Otherwise a refused client has already cost the disk and image-pipeline work the budget exists to ration. It sweeps the mounted route table, so a new upload route is covered as soon as its module is enabled. A sweep is used instead of per-module checks because the limiter is a route argument (a wiring line Stryker cannot mutate), and per-module copies would reseed with every copy of the template.

## Key elements
- `uploadRoutes()` walks every router in `ROUTED_MODULES`. It uses `effectiveRouteTable` to list routes and `guardsOn` to get each route's guards in mount order. It keeps routes whose guards include `upload.image` and returns `[`${module} ${METHOD} ${path}`, guards]` pairs.
- The `finds upload routes to check` test asserts that at least one upload route is found. This stops the sweep from passing vacuously if the walker stops seeing uploads.
- The `it.each(uploadRoutes())` test asserts that `uploads` is present in the guards and that its index is lower than the index of `upload.image`.
- Four `jest.mock` calls replace the `cache`, `route-flag`, `upload` and `rate-limit` middleware modules. Each is backed by a mock factory from `@tests/routes`, loaded with `jest.requireActual`: `cacheMock()`, `routeFlagMock()`, `storageMock()` and `securityMock()`.

## Relationships
- `tests/support/routed-modules.ts` provides `ROUTED_MODULES`, the name-to-router map that the sweep iterates.
- `tests/support/routes.ts` (imported as `@tests/routes`) provides `effectiveRouteTable` and `guardsOn` for route inspection. It also provides the four middleware mock factories (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`) used to mock the middleware modules.

## Notes
- The guards are identified by the names `uploads` and `upload.image`. These names come from the mocked middleware, so the test relies on the mock factories exposing those names.
- The `it.each` test titles are built from the module name, HTTP method and path. A failing route is therefore identifiable directly from the test name.
