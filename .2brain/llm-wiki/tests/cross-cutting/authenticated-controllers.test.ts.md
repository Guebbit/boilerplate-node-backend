---
source: tests/cross-cutting/authenticated-controllers.test.ts
source_sha256: f8ce487fb0ba25d846b72afd17731a8a3b641ddc2de1986ea06dbacdb724105d
context_sha256: 042b838e2eca335b3357734d215581479ac67910810ad70c81f008ad6cab8ff2
generated_at: 2026-12-14T08:26:49.250058+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authenticated-controllers.test.ts

## Purpose
A cross-cutting guard test that checks two invariants about route authentication. First, any controller that asserts `authContext!` must be mounted only on routes that carry `isAuth`. Second, every `requirePermission` rule behind `isAuthOrCredential` must be a tenant-scoped rule with no owner condition. Both checks catch broken auth claims at test time instead of as runtime errors. An example is `undefined.id` on a public route, or a credential caller reaching a route that needs a human-owned rule.

## Key elements
- `moduleNames()`: lists every directory under `MODULES_ROOT`, whether or not it has a router.
- `ASSERTS_AUTH_CONTEXT` (`/\bauthContext!/`): matches only non-null assertions. Optional reads such as `authContext?.x` are deliberately not flagged. The pattern also catches the destructured form `authContext!`.
- `handlersReadingAuthContext(moduleRoot)`: scans `controllers/*.ts` in a module. For any file with an assertion, it collects the names matched by `export const <name> = `.
- `handlersMountedUnauthenticated(router)`: walks `effectiveRouteTable(router)`. It collects every handler in the chain of rows whose `applies` and `chain` lack `isAuth`.
- `permissionsBehindCredentialGuard(router)`: returns the `PermissionAsk`s of rows whose `applies` or `chain` includes `isAuthOrCredential`.
- Three `it` tests:
  - No handler asserting `authContext` is mounted unauthenticated.
  - No rule behind `isAuthOrCredential` is non-tenant or has `conditions`, looked up with `findRule(ruleId(action, subject))`.
  - No rule behind `isAuthOrCredential` has `credential === false`.
- Failures are reported as `"<module>: <handler or ruleId>"` offender lists that are expected to equal `[]`.

## Relationships
- `src/kernel/permissions.ts`: supplies `findRule` and `ruleId`, used to resolve each asked permission to its declared rule (`scope`, `conditions`, `credential`).
- `tests/support/routes.ts`: supplies `effectiveRouteTable` and the `PermissionAsk` type. It also supplies the mock factories (`cacheMock`, `routeFlagMock`, `storageMock`, `securityMock`) used to mock the cache, route-flag, upload and rate-limit middlewares.
- `tests/support/routed-modules.ts`: `routersOfModule(name)` provides the Express routers to inspect.
- `tests/support/paths.ts`: provides `MODULES_ROOT`.
- `tests/unit/scripts/mutation/ci/waves.test.ts`: the file has no visible direct interaction with it.

## Notes
- The first guard filters on `isAuth` only, not `isAuthOrCredential`. This is deliberate. An `sk_...` credential resolves to `request.caller` with no `authContext`, so a `!` read behind the credential guard would be the same broken claim.
- Route authentication comes from the resolved Express stack through `effectiveRouteTable`, not from regexing `routes.ts` source. This handles guards written via variables, spreads, or multi-line `router.use`.
- Controller discovery is textual. A file containing `authContext!` anywhere marks all of its `export const` names as readers, which is a file-level heuristic and not a per-handler analysis.
- The `jest.mock` calls must stay at the top of the file so route modules load with the mocked middlewares.
