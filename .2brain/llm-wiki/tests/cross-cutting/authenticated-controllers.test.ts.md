---
source: tests/cross-cutting/authenticated-controllers.test.ts
source_sha256: 74df57c7359f123c7341a732b6af65f3d3d2db0eb199e64e5580f229b41c8ae2
context_sha256: 78b71abf9f92abb8826d393ebba629de22b3ad0f5963490a5b0f70f197cea487
generated_at: 2026-12-25T00:43:23.452791+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/authenticated-controllers.test.ts

## Purpose
A cross-cutting Jest guard that checks consistency between controllers, route guards, permission rules and webhook fragments. It exists because these invariants span `routes.ts` and the controllers, so no type can enforce them. Failures show up here instead of as runtime errors such as `undefined.id` or a 500.

## Key elements
- **`moduleNames()`**: lists every directory under `MODULES_ROOT`.
- **`ASSERTS_AUTH_CONTEXT`**: the regex `/\bauthContext!/`. It matches only non-null assertions, not optional reads, and it also catches the assertion after destructuring.
- **`handlersReadingAuthContext(moduleRoot)`**: scans `controllers/*.ts` and collects the `export const` names from every file that asserts `authContext!`.
- **`handlersMountedUnauthenticated(router)`**: uses `effectiveRouteTable` to collect the handlers on routes whose guards (`applies` plus `chain`) include neither `isAuth` nor `isAuthOrOwnerToken`.
- **`KINDS_ADMITTED` / `CredentialAsk` / `permissionsBehindCredentialGuard(router)`**: map `isAuthOrCredential` to `api_key` and `personal_token`, and `isAuthOrOwnerToken` to `personal_token`. They return the `requirePermission` asks on routes behind those guards, each with the credential kinds it admits.
- **`readRulesOf(moduleName)`**: parses a module's `asyncapi.webhooks.yaml` and returns each channel's `x-read-rule`, skipping `public` and missing rules.
- **Test groups**:
  - Controllers asserting `authContext!` must not be mounted unauthenticated. A canary requires more than 10 such handlers.
  - Rules behind credential guards must have `scope === 'tenant'`.
  - A rule's `credential` mark must not exclude a kind that its guard admits. A canary requires more than 10 asks.
  - No webhook read rule may have `credential === false`. A canary expects `read:User` to be found.
- The file mocks the cache, route-flag, upload and rate-limit middlewares with helpers from `@tests/routes`.

## Relationships
- `@tests/routes` (`tests/support/routes.ts`) provides `effectiveRouteTable`, `PermissionAsk` and the middleware mocks.
- `@tests/routed-modules` (`tests/support/routed-modules.ts`) provides `routersOfModule`.
- `@tests/paths` (`tests/support/paths.ts`) provides `MODULES_ROOT`.
- `src/kernel/permissions.ts` provides `findRule` and `ruleId`, which look up each rule's `scope` and `credential` mark.
- `@types` (`src/types/index.ts`) provides the `CredentialKind` type. `src/types/auth-context.ts` is a graph neighbor, but this file does not import it directly.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is linked in the dependency graph. This file does not use it directly.

## Notes
- `isAuthOrCredential` is deliberately excluded from the "authenticated" guards. An `sk_...` key resolves to `request.caller` with no `authContext`, so a `!` read behind that guard is still broken. Owner personal tokens do carry `authContext`.
- The route table comes from Express's resolved stack, not from regexing `routes.ts`. Guards written through variables, spreads or multi-line `use` calls are therefore handled correctly.
- Each "actually finds…" canary stops an empty scan from passing as success.
- Owner conditions such as `$caller.id` are allowed on credential-guarded rules, because a key's `caller.id` is its own id. Platform-scoped rules are not allowed.
