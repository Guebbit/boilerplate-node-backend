---
source: src/types/auth-context.ts
source_sha256: e3bbe48e09b31e28b7f8f4e6ef6e5cbeda6e48411615b923ec6e16d0f32b0ef9
context_sha256: a9298612719a8d992cdfef967da92ecb404636b8576e7c843e4999157bc5ccd1
generated_at: 2026-12-29T06:41:07.262784+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/auth-context.ts

## Purpose
Type-only module defining who is making a request (`AuthContext`), what an authorization rule may safely read about them (`Caller`), and what a service reads about the request that carried them (`CallerContext`). It decouples HTTP and auth flow from Mongoose document internals. Controllers, middleware and the `@kernel` resolver port depend on these types, never on `UserDocument`. The builders `callerContextOf` and `tenantCallerContextOf` stay in `http/request.ts`, because they do HTTP work.

## Key elements
- **`AUTHORIZATION_SCOPES` / `AuthorizationScope`**: re-exported from `@api/permission-vocabulary`. They are generated from the `scopes:` in `shared/authorization-keys.generated.yaml`.
- **`AuthContext`**: the resolved caller. It is both the kernel resolver's answer and the transport-safe shape threaded through the request. Fields:
  - Identity: `id`, `email`, `username`, optional `imageUrl`, and `tenantId` (always `DEPLOYMENT_TENANT_ID`, read from the account and never from a request parameter).
  - `roles: { tenant: string | null; platform: string | null }`: one role name per scope.
  - Step-up data: `authTime` (epoch seconds) and `amr`.
  - Account state read fresh on each request: `twoFactorArmed`, `authenticatorArmed`, `verified`, optional `analyticsConsent`.
  - Session and token data: optional `sessionClock`, `tokenRules` (present only for personal-token requests), and `sessionEpoch`.
- **`CredentialKind`**: `'session' | 'api_key' | 'personal_token'`. It labels the credential family that carried the request, and also the `kind` of a refused credential's metric and audit line. `getAuth` is the only writer of `request.credentialKind`.
- **`SessionClock`**: `lastActiveAt` and `startedAt`, the two stamps a session's idle and lifetime countdowns run from.
- **`Caller`** = `TenantCaller | PlatformCaller`, discriminated on `scope`:
  - `TenantCaller` has `scope: 'tenant'` and `tenantId: string`.
  - `PlatformCaller` has `scope: 'platform'` and `tenantId: null`.
  - Both carry optional `id`, `permissions` (readonly keys), `unrestricted` (holds every declared key) and `system` (is `SYSTEM_ACTOR`).
- **`CallerContext`**: what a service needs to know about the request, built once in the controller and passed down. Fields visible here are:
  - `caller`: always tenant scope.
  - `actorRoleName`: the tenant role name, kept for the audit trail only.
  - A field for the api-key or personal-token credential id (`request.credentialId`). Its declaration is cut off in the source I was given.

## Relationships
- `src/kernel/permissions.ts`: `callerForSubject` turns an `AuthContext`'s two role names into one `Caller` per key. `callerInScope` caps a personal token to `tokenRules` and withholds staff roles while `authenticatorArmed` is false. `audienceOf` derives `customer` or `unverified` from `verified`. `holdsEveryDeclaredRule` computes `unrestricted`.
- `src/infrastructure/http/request.ts`: builds `CallerContext` through `callerContextOf` and `tenantCallerContextOf`. It also holds the `STRANGER` default and `request.credentialId` / `credentialKind`.
- `src/kernel/authentication.ts`: the resolver that supplies `AuthContext`, including `authTime`, `amr` and the session fields. `getAuth` writes `credentialKind`.
- `src/kernel/middlewares/authorizations.ts`: the `requireFreshAuth` and `requirePermission` step-up checks read `authTime`, and `Caller` is what guards evaluate.
- `src/infrastructure/observability/audit.ts`: uses `unrestricted`, `system`, `actorRoleName` and the credential id for `actorRole`, `actorRoleName` and `actorCredentialId`.
- `src/infrastructure/observability/analytics/index.ts`: `emitAnalyticsEvent` uses `analyticsConsent` carried on `CallerContext`.
- Other listed neighbors (`kernel/ability.ts`, `kernel/access/query.ts`, `kernel/translation.ts`, `forbidden.ts`, `security-events.ts`, `rate-limit.ts`, `globals.d.ts`, and the `scripts/` files): they sit in the dependency graph as consumers of these types.

## Notes
- `Caller` has required `scope` and `permissions`, which makes it fail closed. A stranger is built as a value with `anonymousCaller()`, not handled as a missing caller.
- `AuthContext` describes what a caller is. `Caller` exposes only what a rule may ask, so identity fields such as `email` and `roles` are deliberately absent from it.
- A request acts in exactly one scope, even though a person may hold both a tenant role and a platform role.
- Role names are data (kept in the roles YAML) and keys are code. Nothing decides from `roles` directly.
- `unrestricted` and `system` are precomputed on `Caller` because `infrastructure` may not import from `kernel` (see `eslint.config.ts`).
- `CallerContext` is passed explicitly rather than read from `AsyncLocalStorage`, so a missing context is a compile error.
