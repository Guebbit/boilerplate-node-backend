---
source: tests/cross-cutting/upload-limiter-routes.test.ts
source_sha256: cffbf6f0ea5186148c4cf1801ca88abfed3cedd4a414d237569fba6c2590c81d
context_sha256: 65266b83fc7a7ad654d351b80911830ccf1e83cd72aee0a1d9ce41d5c6f72d3a
generated_at: 2026-12-14T13:03:19.920072+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/upload-limiter-routes.test.ts

## Purpose
A cross-cutting Jest test that enforces one app-wide rule: every route using `upload.image` must mount the shared `uploads` rate-limiter guard before it. The limiter has to run before multer buffers the body, so a refused client never costs the disk or image pipeline work. It sweeps the mounted route table instead of checking each module, so new upload routes are covered once their module is enabled. The header says a per-module check was avoided because the limiter is a route argument (wiring Stryker cannot mutate), and because per-module copies of the template would reseed with every copy.

## Key elements
- `uploadRoutes()`: walks `ROUTED_MODULES`. It calls `effectiveRouteTable(router)` and `guardsOn(router, "METHOD path")` for each route. It keeps only routes whose guards include `upload.image`, and returns `[`${module} ${METHOD} ${path}`, guards]` pairs with guards in mount order.
- Module mocks: the file mocks the `cache`, `route-flag`, `upload` and `rate-limit` middleware modules. It uses `cacheMock()`, `routeFlagMock()`, `storageMock()` and `securityMock()` from `@tests/routes`, loaded through `jest.requireActual`.
- `finds upload routes to check`: a non-vacuity guard that asserts at least one upload route is found.
- `it.each(uploadRoutes())`: for each upload route, asserts that `uploads` is present in the guards and that its index is lower than `upload.image`'s.

## Relationships
- `tests/support/routes.ts` (imported as `@tests/routes`): supplies `effectiveRouteTable`, `guardsOn`, and the four middleware mock factories used for the module mocks.
- `tests/support/routed-modules.ts` (imported as `@tests/routed-modules`): supplies `ROUTED_MODULES`, the map of module name to router that the test sweeps.

## Notes
- The mocks must be in place because the guard names the test checks (`uploads`, `upload.image`) come from the mocked middleware. The file does not show how the mocks produce those names.
- `it.each` rows are built at collection time, so the sanity test is needed to catch a walker that silently returns nothing.
- Because `indexOf` returns -1 for a missing `uploads`, the `>= 0` assertion is what makes a missing guard fail clearly.
