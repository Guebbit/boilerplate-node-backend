---
source: tests/cross-cutting/write-routes-are-guarded.test.ts
source_sha256: 87a2572b66e25b82ae834355769394b001956936e3efe4bd363f0980c0582ae5
context_sha256: d492e14e8a1fcc689ce560059ee540504f10c2a25772f734500c86c2d2aefbbd
generated_at: 2026-12-14T13:04:18.339990+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/write-routes-are-guarded.test.ts

## Purpose
An app-wide Jest guard that every write route (POST, PUT, PATCH, DELETE) of every routed module is authenticated by default and sits behind a `requirePermission` key, unless it is listed in `WRITE_EXCEPTIONS` with a reason. It lives here, not in per-module `routes.test.ts` files, so a module with no route test, or a newly added module, is still checked.

## Key elements
- `WRITE_METHODS`: the set of state-changing HTTP methods the guard applies to.
- `WriteException`: `{ requiresAuth, reason }`. `requiresAuth: false` is for routes that need no session, either because none exists yet (login, signup) or because a token in the request is the credential (emailed reset, verify or confirm links, refresh cookie). Every other exception is authenticated but keyless, because the write acts on the caller's own resource.
- `WRITE_EXCEPTIONS`: the exception table, keyed `${module} ${METHOD} ${path}`. It currently holds only `account` routes (profile, email change, password, reauth, 2FA, sessions, OAuth links, login and logout steps, and so on).
- `writesOn(router)`: lists a router's write routes as `METHOD path` signatures, using `effectiveRouteTable`.
- Test cases in the `describe`:
  - **Module coverage:** every directory under `MODULES_ROOT` that has a `routes.ts` must appear in `ROUTED_MODULES`. Keys containing `@` are extra mounts and are ignored.
  - **Stale exceptions:** every exception for a deployed module must still match a mounted write route.
  - **Per-route guard check:** one `it.each` per module, over its write routes. A route with no exception must have both an identity guard and `requirePermissionGuard`, with the identity guard first. An exception must have no permission guard, and an identity guard only when `requiresAuth` is true.

## Relationships
- `@tests/routes` (`tests/support/routes.ts`): supplies `effectiveRouteTable`, `guardsOn` and `identityGuardIndex` for inspecting routers. It also supplies `cacheMock`, `routeFlagMock`, `storageMock` and `securityMock`, which this file registers as mocks for the cache, route-flag, upload and rate-limit middlewares.
- `@tests/routed-modules` (`tests/support/routed-modules.ts`): supplies `ROUTED_MODULES`, a map from module name (or `name@/basePath`) to router. The tests iterate over it.
- `@tests/paths` (`tests/support/paths.ts`): supplies `MODULES_ROOT`, which the coverage test scans for `routes.ts` files.

## Notes
- To add a keyless write route, add an entry to `WRITE_EXCEPTIONS` with a reason. Otherwise the route must have an identity guard followed by `requirePermissionGuard`.
- The stale-exception check skips exceptions for modules that are not in `ROUTED_MODULES`, such as modules not deployed in the current tier.
- Modules that mount no write routes (the comment names `observability`) are skipped, because `it.each` rejects an empty table.
- `account POST /export` is a read sent as a POST, because `requireFreshAuth` needs a body-free request.
