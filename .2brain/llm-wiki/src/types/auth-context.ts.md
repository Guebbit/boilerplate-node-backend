---
source: src/types/auth-context.ts
source_sha256: e3bbe48e09b31e28b7f8f4e6ef6e5cbeda6e48411615b923ec6e16d0f32b0ef9
context_sha256: a9298612719a8d992cdfef967da92ecb404636b8576e7c843e4999157bc5ccd1
generated_at: 2026-12-29T05:27:29.225163+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/auth-context.ts

## Purpose
Type-only module defining who is making a request (`AuthContext`), what an authorization rule may safely read about them (`Caller`), and what a service reads about the request that carried them (`CallerContext`). It decouples controllers, middleware and the `@kernel` resolver port from Mongoose `UserDocument` internals. The builders `callerContextOf` and `tenantCallerContextOf` are deliberately not here. They live in `http/request.ts` because they do HTTP work.

## Key elements
- **`AUTHORIZATION_SCOPES` / `AuthorizationScope`**: re-exported from `@api/permission-vocabulary`. They are generated from the `scopes:` in `shared/authorization-keys.generated.yaml`, which is the only place the scopes are spelled out.
- **`AuthContext`**: the resolved caller. It is both the kernel resolver's answer and the transport-safe shape threaded through a request.
  - Identity fields: `id`, `email`, `username`, `imageUrl?`, `tenantId`.
  - `roles`: `{ tenant: string | null; platform: string | null }`, with one role name per scope.
  - Step-up and second-factor fields: `authTime` (epoch seconds), `amr`, `twoFactorArmed` and `authenticatorArmed`.
  - `verified`: whether the account's address is proven.
  - Optional fields: `analyticsConsent`, `sessionClock`, `tokenRules` (present only for personal-token requests) and `sessionEpoch`.
- **`CredentialKind`**: `'session' | 'api_key' | 'personal_token'`. It names which credential family carried a request. It is also the `kind` label on a refused credential's metric and audit line. `getAuth` is the only writer of `request.credentialKind`.
- **`SessionClock`**: `{ lastActiveAt, startedAt }`, the two stamps a session's idle and lifetime countdowns run from.
- **`Caller`**: the union `TenantCaller | PlatformCaller`, discriminated on `scope`.
  - **`TenantCaller`**: has a `string` `tenantId`.
  - **`PlatformCaller`**: has `tenantId: null`.
  - Both carry `id?`, `permissions`, `unrestricted` and `system`.
- **`CallerContext`**: what a service needs about the request. It has a tenant-scope `caller`, an optional `actorRoleName` and an optional `actorCredentialId` (the api-key or personal token behind the caller). The file continues past what is shown here.

## Relationships
- **`kernel/permissions.ts`** is the main counterpart. `callerForSubject` turns an `AuthContext`'s two role names into one `Caller` per key. `callerInScope`, `audienceOf`, `keysInScope` and `holdsEveryDeclaredRule` are referenced in the doc comments.
- **`infrastructure/http/request.ts`** holds `callerContextOf` and `tenantCallerContextOf`, which build a `CallerContext` from a live request. It also holds `STRANGER`.
- **`kernel/authentication.ts`** is the sign-in resolver that sets `authTime`, `amr` and the other `AuthContext` fields. It also hosts `getAuth`, the sole writer of `request.credentialKind`.
- **`kernel/middlewares/authorizations.ts`** hosts `requireFreshAuth` and `requirePermission`. Both read `authTime` and the step-up tier.
- **`infrastructure/observability/audit.ts`** reads `unrestricted` and `system` for `actorRole`, and `actorRoleName` and `actorCredentialId`.
- **`infrastructure/observability/analytics/index.ts`** uses `CallerContext` and `analyticsConsent` for `emitAnalyticsEvent`.
- **`scripts/`, `src/kernel/ability.ts`, `kernel/access/query.ts`, `observability/forbidden.ts`, `security-events.ts` and `rate-limit.ts`** are other graph neighbors. I did not check how each of them uses these types.

## Notes
- **Fail-closed design:** `Caller.scope` and `permissions` are required. An anonymous request is a value built with `anonymousCaller()`, not an absent caller. `id` is optional because a stranger has none. A rule that is handed an undefined id drops itself rather than widening (see `resolveConditions`).
- **Narrowing on `scope`:** this gives a module its tenant id as a `string` with no runtime check and no `!`.
- **One scope per request:** `roles` holds one name per scope, but a request acts in exactly one. Names are data kept in the roles YAML. Keys are code. Nothing decides from the role names directly.
- **`tenantId` source:** it is read from the account (`DEPLOYMENT_TENANT_ID`), never from a request parameter, so a cross-tenant read cannot be expressed by accident.
- **No kernel import from infrastructure:** `unrestricted` and `system` are precomputed on `Caller` so that `infrastructure` code needn't import from `kernel`, which `eslint.config.ts` forbids.
- **`CallerContext` is threaded explicitly, not via `AsyncLocalStorage`:** a missing context is then a compile error.
- **`CallerContext.caller` is always tenant scope:** platform work resolves its own caller in the guard.
- **Fresh reads:** `twoFactorArmed`, `authenticatorArmed`, `verified` and `analyticsConsent` are read fresh on every request.
- **Staff roles need an authenticator app:** a staff role grants nothing while `authenticatorArmed` is false.
