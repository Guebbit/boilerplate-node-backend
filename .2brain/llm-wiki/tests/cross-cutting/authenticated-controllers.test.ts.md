---
source: tests/cross-cutting/authenticated-controllers.test.ts
source_sha256: 96e08005234373ad06ae6d2fb3ea0c0b92a0762bb7abb6cb5042e33aaada42e8
context_sha256: 78b71abf9f92abb8826d393ebba629de22b3ad0f5963490a5b0f70f197cea487
generated_at: 2026-12-24T04:31:04.985706+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authenticated-controllers.test.ts

## Purpose
A cross-cutting guard test with two groups of checks. The first checks that any controller asserting `authContext!` is only mounted on routes behind `isAuth` or `isAuthOrOwnerToken`. The second checks that every `requirePermission` rule sitting behind a credential guard (`isAuthOrCredential` or `isAuthOrOwnerToken`) is tenant-scoped and not flagged off for a credential kind that the guard admits. Without these checks, the failures would show up at runtime, for example as `undefined.id` on a public route.

## Key elements
- `moduleNames()`: lists every directory under `MODULES_ROOT`, whether or not it has a router.
- `ASSERTS_AUTH_CONTEXT` (`/\bauthContext!/`): matches only non-null assertions. Optional reads such as `authContext?.x` are deliberately not flagged. Matching `authContext!` alone also catches the assertion after destructuring.
- `handlersReadingAuthContext(moduleRoot)`: scans `controllers/*.ts` in a module. If a file contains an assertion, it collects that file's `export const <name> = ` handler names.
- `handlersMountedUnauthenticated(router)`: uses `effectiveRouteTable` to collect the handlers on routes whose `applies` and `chain` contain neither `isAuth` nor `isAuthOrOwnerToken`.
- `KINDS_ADMITTED`: maps `isAuthOrCredential` to `api_key` and `personal_token`, and `isAuthOrOwnerToken` to `personal_token`.
- `CredentialAsk`: a `PermissionAsk` extended with `admits`, the credential kinds the guard allows.
- `permissionsBehindCredentialGuard(router)`: returns every permission ask on routes behind a credential guard, each tagged with the kinds that guard admits.
- Test 1, "every controller reading the caller is mounted behind isAuth": fails if an asserting handler is also mounted unauthenticated. Offenders are reported as `module: handler`.
- Test 2, "asks for a tenant rule": fails if `findRule(ruleId(action, subject))` is missing or its `scope` is not `'tenant'`.
- Test 3, "no rule marked off for a kind its guard admits": fails if the rule's `credential` mark is `false`, or if its `notFor` list includes any kind in `admits`.

## Relationships
- `@kernel/permissions` (`src/kernel/permissions.ts`): provides `findRule` and `ruleId`, used to look up each asked rule's `scope` and `credential` metadata.
- `@types` (`src/types/index.ts`, and `auth-context.ts` behind it): provides the `CredentialKind` type used by `KINDS_ADMITTED` and `CredentialAsk`.
- `@tests/routes` (`tests/support/routes.ts`): provides `effectiveRouteTable` and the `PermissionAsk` type. It also provides the `cacheMock`, `routeFlagMock`, `storageMock` and `securityMock` factories that the file's mock setup uses.
- `@tests/routed-modules` (`tests/support/routed-modules.ts`): `routersOfModule(name)` supplies the Express routers to inspect.
- `@tests/paths` (`tests/support/paths.ts`): `MODULES_ROOT` is the location of the module directories.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor. The file content shows no direct interaction with it.

## Notes
- The cache, route-flag, upload and rate-limit middlewares are mocked through `jest.requireActual('@tests/routes')`. This lets routers be loaded without their real infrastructure.
- Test 1 deliberately excludes `isAuthOrCredential`. An `sk_...` API key resolves to `request.caller` without an `authContext`, so an `authContext!` read behind that guard would be a real bug. A personal token does carry its owner's `authContext`, which is why `isAuthOrOwnerToken` is allowed. Widening the filter would remove the only check against that failure.
- Route authentication comes from Express's resolved route table, not from regexing `routes.ts`. Guards applied through variables, spreads or multi-line `router.use` are therefore seen correctly.
- Controller scanning is name-based and per module. A handler is flagged if its exported name matches any unauthenticated mounted handler in that module's routers.
- Owner conditions such as `$caller.id` are allowed behind credential guards. Only platform-scoped rules are rejected.
