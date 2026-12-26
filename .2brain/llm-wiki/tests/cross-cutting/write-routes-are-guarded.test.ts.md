---
source: tests/cross-cutting/write-routes-are-guarded.test.ts
source_sha256: 51e521647a2293574272199339d9dc3d841110efc887d378ce1a08198a4095f3
context_sha256: d492e14e8a1fcc689ce560059ee540504f10c2a25772f734500c86c2d2aefbbd
generated_at: 2026-12-25T00:45:54.006008+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/write-routes-are-guarded.test.ts

## Purpose
An app-wide Jest guard asserting that every write route (POST/PUT/PATCH/DELETE) in every routed module is authenticated and sits behind a `requirePermission` key by default. Routes that deliberately differ must be listed, with a reason, in `WRITE_EXCEPTIONS`. It lives here instead of in per-module `routes.test.ts` files so that a module with no route test, or a newly added one, is still covered.

## Key elements
- `WRITE_METHODS`: the set of HTTP methods treated as writes.
- `WriteException`: `{ requiresAuth, reason }`.
  - `requiresAuth: false` is for routes with no session, either because none exists yet (login, signup) or because a token in the request is the credential (emailed links, refresh cookie).
  - `requiresAuth: true` is for authenticated routes that need no key because they act on the caller's own resource.
- `WRITE_EXCEPTIONS`: a record keyed `${module} ${METHOD} ${path}`. All current entries are in the `account` module: login, signup, password, reauth, 2FA, sessions, OAuth links, email change/verify, and similar routes.
- `writesOn(router)`: returns `METHOD path` signatures for the write routes on a router, using `effectiveRouteTable`.
- The `describe` block has three kinds of test:
  - **Module coverage:** `ROUTED_MODULES` keys without `@` must match the module directories under `MODULES_ROOT` that contain a `routes.ts`.
  - **Stale exceptions:** every exception for a deployed module must still match a mounted write route.
  - **Per-route checks:** a generated `it.each` for each module's writes (skipped when a module has none, e.g. `observability`). It computes the guard list with `guardsOn`, finds the identity guard with `identityGuardIndex`, and looks up `requirePermissionGuard`. For a default route it expects an identity guard followed by `requirePermissionGuard`. For an exception it expects no permission guard, and an identity guard only if `requiresAuth` is true.

## Relationships
- `tests/support/routes.ts` provides `effectiveRouteTable`, `guardsOn` and `identityGuardIndex`. It also provides the mock factories (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`) that this file's mocks of the cache, route-flag, upload and rate-limit middlewares are built from.
- `tests/support/routed-modules.ts` provides `ROUTED_MODULES`, the map of module name (or `name@/basePath`) to router that the tests iterate over.
- `tests/support/paths.ts` provides `MODULES_ROOT`, which is scanned for module directories that have a `routes.ts`.
- These are imported through the `@tests/routes`, `@tests/routed-modules` and `@tests/paths` aliases.

## Notes
- Exceptions for modules not present in `ROUTED_MODULES` (removed, or not in the deployed tier) are ignored by the stale check.
- `@`-suffixed `ROUTED_MODULES` keys are extra mounts of a module and are excluded from the directory-parity check.
- `POST /export` is on the exceptions list as "a read wearing a POST", because `requireFreshAuth` needs a body-free request.
- Adding a new write route without a permission key fails the test until it is added to `WRITE_EXCEPTIONS` with a reason.
