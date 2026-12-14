---
source: src/types/auth-context.ts
source_sha256: 5dc5667b817272e45cc20d99e661c672607c71453e005df2ce5d57c512a01992
context_sha256: a9298612719a8d992cdfef967da92ecb404636b8576e7c843e4999157bc5ccd1
generated_at: 2026-12-14T08:21:27.260405+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/auth-context.ts

## Purpose
Defines the types describing who is making a request. They are `AuthContext` (the resolved caller), `Caller` (what an authorization rule may safely read), and `CallerContext` (what a service reads about the request that carried the caller). The file decouples HTTP and auth flow from Mongoose document internals. Controllers, middleware and the `@kernel` resolver port depend on these types and never on `UserDocument`.

## Key elements
- **`AUTHORIZATION_SCOPES` / `AuthorizationScope`**: re-exported from `@api/permission-vocabulary`. They are generated from the `scopes:` of `shared/authorization-keys.generated.yaml`, so the YAML is the only place scopes are spelled.
- **`AuthContext`**: the resolved caller. It is used both as the kernel resolver's answer and as the transport-safe shape threaded through the request. Fields:
  - Identity: `id`, `email`, `username`, optional `imageUrl`.
  - `roles`: `{ tenant: string | null; platform: string | null }`, one role name per scope.
  - `tenantId`: the account's site, read from the account and never from a request parameter.
  - Session proof: `authTime` (epoch seconds, from the token's `auth_time` claim) and `amr` (RFC 8176 values).
  - Account state, read fresh on every request: `twoFactorArmed`, `authenticatorArmed`, `verified`, optional `analyticsConsent`.
  - Optional `sessionClock`.
- **`SessionClock`**: `lastActiveAt` and `startedAt` dates. The idle and lifetime countdowns run from these.
- **`Caller`**: the union `TenantCaller | PlatformCaller`, discriminated on `scope`.
  - **`TenantCaller`**: `scope: 'tenant'`, `tenantId: string`.
  - **`PlatformCaller`**: `scope: 'platform'`, `tenantId: null`.
  - Both arms carry optional `id`, `permissions: readonly string[]`, `unrestricted` (holds every declared key) and `system` (is `SYSTEM_ACTOR`).
- **`CallerContext`**: what a service needs to know about the request. Fields:
  - `caller`: always tenant scope.
  - Optional `actorRoleName`, `actorCredentialId`, `ip`, `userAgent`, `host`, `requestId`, `clientRequestId`.
  - `locale` follows these, as the fallback language from `Accept-Language`. The prompt cuts the file off while describing it, so its full definition is not documented here.

## Relationships
- `src/kernel/permissions.ts`: `callerForSubject` turns an `AuthContext`'s two role names into exactly one `Caller` per key. `keysInScope`, `callerInScope`, `audienceOf` and `holdsEveryDeclaredRule` read or produce these fields.
- `src/infrastructure/http/request.ts`: builds a `CallerContext` from a live request via `callerContextOf` and `tenantCallerContextOf`. These stay there because they are HTTP work. It also defines `STRANGER`.
- `src/infrastructure/observability/audit.ts`: the audit trail uses `actorRole`, `actorRoleName` and `actorCredentialId`, derived from `unrestricted`, `system`, `actorRoleName` and `actorCredentialId`.
- `src/infrastructure/observability/analytics/index.ts`: `emitAnalyticsEvent` has its own gate on the consent carried through to `CallerContext`.
- `src/kernel/authentication.ts`, `src/kernel/ability.ts`, `src/kernel/access/query.ts` and `src/kernel/middlewares/authorizations.ts`: kernel code that resolves, evaluates and guards by `AuthContext` and `Caller`.
- `scripts/contracts/permission-security.ts` and `scripts/docs/generate-role-matrix.ts`: tooling in the permissions area. The visible content does not say how they use this file.
- The other neighbors (`src/infrastructure/http/middlewares/rate-limit.ts`, `src/infrastructure/observability/forbidden.ts`, `src/infrastructure/observability/security-events.ts`, `src/kernel/translation.ts`, `src/globals.d.ts`) are related in the dependency graph. The visible content does not show how they use these types.

## Notes
- `scope` and `permissions` are required on `Caller`, so a caller cannot be half-formed. An anonymous request is built with `anonymousCaller()`, never left as a gap.
- A request acts in exactly one scope, even though a person may hold roles in both. Role names are data a deployment may rename. Decisions are made from permission keys, never directly from `roles`.
- `infrastructure` may not import from `kernel` (see `eslint.config.ts`). That is why `unrestricted` and `system` are precomputed on `Caller` instead of being derived at call sites.
- `CallerContext` is passed explicitly rather than read from `AsyncLocalStorage`, so a missing one is a compile error.
- `actorRoleName` is for display and audit only. Decisions come from `caller`.
