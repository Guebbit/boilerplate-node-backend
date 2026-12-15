---
source: tests/cross-cutting/authenticated-controllers.test.ts
source_sha256: 2a22b1955194f9b6792ee8ebbcddf9102d5afdd520828edadcd65c77daa470ab
context_sha256: 042b838e2eca335b3357734d215581479ac67910810ad70c81f008ad6cab8ff2
generated_at: 2026-12-14T12:53:49.003979+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authenticated-controllers.test.ts

## Purpose
A cross-cutting guard test that checks two invariants about authentication and permissions on routes. Controllers that assert `authContext!` must only be mounted behind `isAuth`. Permission rules asked for behind `isAuthOrCredential` must be tenant-scoped with no owner condition. These facts live in route wiring (`routes.ts`) and so can't be enforced by types. The test catches them before they surface as a runtime `undefined.id` or a 500 when a credential reaches the route.

## Key elements
- `moduleNames()`: lists every directory under `MODULES_ROOT`, whether or not it has a router.
- `ASSERTS_AUTH_CONTEXT` (`/\bauthContext!/`): matches only non-null assertions. Optional reads such as `authContext?.x` are left unflagged on purpose, because routes behind `isAuthOrCredential` may read `authContext` when it is present. It matches `authContext!` rather than `request.authContext!`, so destructuring doesn't hide the assertion.
- `handlersReadingAuthContext(moduleRoot)`: scans `controllers/*.ts` in a module. For each file that contains an assertion, it collects the names matched by `export const <name> =`.
- `handlersMountedUnauthenticated(router)`: walks `effectiveRouteTable(router)`. It collects every handler in the chain of any route that doesn't carry `isAuth` in `applies` or `chain`.
- `permissionsBehindCredentialGuard(router)`: returns the `permissions` (`PermissionAsk[]`) of routes that carry `isAuthOrCredential`.
- Test group 1, "every controller reading the caller is mounted behind isAuth":
  - Asserts that no handler using `authContext!` is mounted on a route without `isAuth`.
  - A canary test requires more than 10 such handlers, so an empty result can't mean "nothing was read".
- Test group 2, "every requirePermission behind isAuthOrCredential…":
  - Asserts each asked rule resolves via `findRule(ruleId(action, subject))` to `scope === 'tenant'` with `conditions === undefined`.
  - Asserts no such rule has `credential === false`.
  - A canary requires more than 10 asks.
- Four `jest.mock` calls replace the cache, route-flag, upload and rate-limit middlewares with mocks from `@tests/routes` (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`). This lets the routers load.

## Relationships
- `@tests/routes` (`tests/support/routes.ts`): supplies `effectiveRouteTable`, the `PermissionAsk` type and the four middleware mocks. The route table is the source of truth for which routes are guarded.
- `@tests/routed-modules` (`tests/support/routed-modules.ts`): `routersOfModule(name)` provides each module's Express routers.
- `@tests/paths` (`tests/support/paths.ts`): provides `MODULES_ROOT`, the directory scanned for modules and controllers.
- `@kernel/permissions` (`src/kernel/permissions.ts`): provides `findRule` and `ruleId`, used to look up each asked permission's `scope`, `conditions` and `credential`.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: listed as a graph neighbor. This file shows no direct interaction with it.

## Notes
- The first guard filters on `isAuth` only, not `isAuthOrCredential`. An `sk_...` credential resolves to `request.caller` with no `authContext`, so an `authContext!` read behind the credential guard is equally broken. Widening the filter would remove the only check between that split and a 500.
- Routes are resolved from the real Express stack via `effectiveRouteTable`, not by regexing `routes.ts`. Guards written through variables, spreads or multi-line `router.use` therefore still count.
- Handler detection is name-based. It collects `export const` names in controller files that contain an assertion, and it matches them against mounted handler names. Any exported handler in such a file counts as reading the auth context.
- Both canaries use a threshold of `> 10`, so it may need adjusting if the counts legitimately fall.
