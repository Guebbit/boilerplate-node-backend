---
source: src/types/auth-context.ts
source_sha256: bcea4ed9d224d2407140bd7936c6de90eafc94b2de45aa04f4475dfcde2366a6
context_sha256: a9298612719a8d992cdfef967da92ecb404636b8576e7c843e4999157bc5ccd1
generated_at: 2026-12-25T00:40:48.713743+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/auth-context.ts

## Purpose
Defines the types for who is making a request and what each layer may read about them. These are `AuthContext` (the resolved caller), `Caller` (the narrower shape an authorization rule may read) and `CallerContext` (what a service reads about the request). Controllers, middleware and the `@kernel` resolver port depend on these types rather than on `UserDocument`. That keeps HTTP and auth flow separate from Mongoose internals. The functions that build a `CallerContext` from a live request (`callerContextOf`, `tenantCallerContextOf`) live in `src/infrastructure/http/request.ts`, not here.

## Key elements
- **`AUTHORIZATION_SCOPES` / `AuthorizationScope`**: re-exported from `@api/permission-vocabulary`. They are generated from the `scopes:` section of `shared/authorization-keys.generated.yaml`, so the YAML is the only place scopes are spelled out.
- **`AuthContext`**: the resolved caller. It is both the kernel resolver's answer and the transport-safe DTO.
  - Identity fields: `id`, `email`, `username`, `imageUrl?`, `tenantId`.
  - `roles: { tenant: string | null; platform: string | null }`: one role name per scope.
  - Session proof: `authTime` (epoch seconds, taken from the token's `auth_time` claim) and `amr` (RFC 8176 values).
  - Account state, read fresh on each request: `twoFactorArmed`, `authenticatorArmed`, `verified`, `analyticsConsent?`.
  - Optional credential and session fields: `sessionClock?`, `tokenRules?` (present only for a personal token), `sessionEpoch?`.
- **`CredentialKind`**: `'session' | 'api_key' | 'personal_token'`. It names which credential family carried the request. It is also the `kind` label on a refused credential's metric and audit line. `getAuth` is the only writer of the request's `credentialKind`.
- **`SessionClock`**: `lastActiveAt` and `startedAt` (both `Date`). The idle and lifetime countdowns run from these.
- **`Caller`**: the union `TenantCaller | PlatformCaller`, discriminated on `scope`. This is what an authorization decision sees.
  - **`TenantCaller`**: `scope: 'tenant'`, `tenantId: string`, optional `id`, `permissions`, `unrestricted` and `system`.
  - **`PlatformCaller`**: `scope: 'platform'`, `tenantId: null`, with the same other fields.
  - `unrestricted` means the caller holds every key its scope declares.
  - `system` marks `SYSTEM_ACTOR`, the application acting on nobody's behalf.
- **`CallerContext`**: what a service needs to know about the request. It is built once in the controller and passed down. Fields visible in this excerpt:
  - `caller`: a tenant-scope `Caller`.
  - `actorRoleName?`: the tenant role name, kept for the audit trail.
  - A field for the api-key or personal-token credential id, which is the request's `credentialId`.

## Relationships
- `src/kernel/permissions.ts`: the docs name `callerForSubject`, `keysInScope`, `callerInScope`, `audienceOf` and `holdsEveryDeclaredRule`. They turn an `AuthContext`'s two role names into one `Caller` per key. They also compute `unrestricted` and the `customer` or `unverified` audience.
- `src/infrastructure/http/request.ts`: builds `CallerContext` through `callerContextOf` and `tenantCallerContextOf`, and holds the `STRANGER` value.
- `src/kernel/authentication.ts`: the resolver and `getAuth` flow. `getAuth` writes the request's `credentialKind`.
- `src/infrastructure/observability/audit.ts` and `src/infrastructure/observability/analytics/index.ts`: consume `CallerContext`. The audit trail reads `actorRole`, `actorRoleName` and `actorCredentialId`. `emitAnalyticsEvent` uses `analyticsConsent`.
- `src/kernel/ability.ts`, `src/kernel/access/query.ts` and `src/kernel/middlewares/authorizations.ts`: the neighbor list puts these here. This excerpt only names `resolveConditions` as handling a `Caller` with no id.
- Other neighbors (`scripts/contracts/permission-security.ts`, `scripts/docs/generate-role-matrix.ts`, `src/globals.d.ts`, `src/infrastructure/http/middlewares/rate-limit.ts`, `src/infrastructure/observability/forbidden.ts`, `src/infrastructure/observability/security-events.ts`, `src/kernel/translation.ts`): they appear in the dependency graph, but this excerpt shows no specific interaction with them.

## Notes
- `scope` and `permissions` on `Caller` are required, so a caller cannot be half-built. This is the fail-closed design. An anonymous request is a built value, `anonymousCaller()`, not an absent one.
- A rule that needs an `id` and receives none drops its own rule instead of widening access (see `resolveConditions`).
- Narrowing on `scope` gives a proven `tenantId` (`string` or `null`) with no runtime check.
- `AuthContext.roles` holds names, and a deployment may rename them. Decisions are never made from the names directly. They are turned into permission keys first.
- A single request acts in exactly one scope. `callerForSubject` picks the scope that the key being checked belongs to.
- `tenantId` comes from the account (`DEPLOYMENT_TENANT_ID`), never from a request parameter.
- `CallerContext.caller` is always tenant scope. Platform work resolves its own caller per key in the guard.
- `CallerContext` is passed explicitly instead of read from `AsyncLocalStorage`, so a missing one is a compile error.
- `unrestricted` and `system` are precomputed on `Caller` because `infrastructure` may not import from `kernel` (see `eslint.config.ts`).
- `actorRoleName` is for audit display only. A renamed role can make it stale, but it never affects a decision.
