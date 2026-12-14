---
source: tests/cross-cutting/write-routes-are-guarded.test.ts
source_sha256: 87a2572b66e25b82ae834355769394b001956936e3efe4bd363f0980c0582ae5
context_sha256: d492e14e8a1fcc689ce560059ee540504f10c2a25772f734500c86c2d2aefbbd
generated_at: 2026-12-14T08:34:41.955255+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/write-routes-are-guarded.test.ts

## Purpose
An app-wide Jest guard asserting that every write route (POST/PUT/PATCH/DELETE) in every routed module is authenticated and sits behind a `requirePermission` key by default. Routes that deliberately differ must be listed in `WRITE_EXCEPTIONS` with a reason. It lives here, rather than in each module's `routes.test.ts`, so that a module with no route test (or a newly added one) is still covered.

## Key elements
- `WRITE_METHODS`: the set of state-changing HTTP methods the guard applies to.
- `WriteException` (`requiresAuth`, `reason`): describes one exemption. `requiresAuth: false` is for routes with no session by nature (login, signup, or an emailed or cookie token acting as the credential). `requiresAuth: true` means authenticated but keyless, because the write is scoped to the caller's own resource.
- `WRITE_EXCEPTIONS`: record keyed `${module} ${METHOD} ${path}`. All current entries are in the `account` module (profile, email change, password, reauth, 2FA, sessions, OAuth links, email verification, login/refresh/logout).
- `writesOn(router)`: lists a router's write routes as `METHOD path` signatures, using `effectiveRouteTable`.
- Test cases:
  - Module coverage: every module directory containing `routes.ts` must appear in `ROUTED_MODULES`. Keys containing `@` are extra mounts and are ignored.
  - No stale exceptions: every exception for a deployed module must still match a mounted write route.
  - Per-route test (`it.each` over each module's writes):
    - Default route: it must have `requirePermissionGuard` and an identity guard, with the identity guard first.
    - Exception route: it must have no permission guard, and an identity guard only if `requiresAuth` is true.

## Relationships
- `tests/support/routes.ts`: provides `effectiveRouteTable`, `guardsOn` and `identityGuardIndex`, which are used to inspect routers. It also provides the `cacheMock`, `routeFlagMock`, `storageMock` and `securityMock` factories, which this test uses as mocks for the cache, route-flag, upload and rate-limit middlewares.
- `tests/support/routed-modules.ts`: supplies `ROUTED_MODULES`, the map of module name to router that is iterated.
- `tests/support/paths.ts`: supplies `MODULES_ROOT`, which is scanned for module directories that have a `routes.ts`.

## Notes
- Modules with no write routes (e.g. `observability`) are skipped, because `it.each` rejects an empty table.
- Exceptions for modules not in `ROUTED_MODULES` are not treated as stale, since the module may be removed or not part of the deployed tier.
- Adding a new write route that needs no key means adding an entry here with a reason. Otherwise the test fails.
- `POST /export` is a deliberate exception: it is a read sent as a POST because `requireFreshAuth` needs a body-free request.
