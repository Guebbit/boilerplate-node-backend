---
source: src/types/auth-context.ts
source_sha256: bcea4ed9d224d2407140bd7936c6de90eafc94b2de45aa04f4475dfcde2366a6
context_sha256: a9298612719a8d992cdfef967da92ecb404636b8576e7c843e4999157bc5ccd1
generated_at: 2026-12-24T04:29:55.509096+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/auth-context.ts

## Purpose
Defines the types for who is making a request. `AuthContext` is the resolved caller, `Caller` is what an authorization rule may safely read about them, and `CallerContext` is what a service reads about the request that carried them. This decouples controllers, middleware and the `@kernel` resolver port from Mongoose `UserDocument` internals. Builders such as `callerContextOf` and `tenantCallerContextOf` live in `src/infrastructure/http/request.ts`, because that is HTTP work and not a type.

## Key elements
- **`AUTHORIZATION_SCOPES` / `AuthorizationScope`**: re-exported from `@api/permission-vocabulary`. They are generated from the `scopes:` in `shared/authorization-keys.generated.yaml`, so the YAML is the only place the scopes are spelled.
- **`AuthContext`**: the resolved caller. It serves as both the kernel resolver's answer and the transport-safe request shape. Fields:
  - Identity: `id`, `email`, `username`, `imageUrl?`.
  - `roles: { tenant: string | null; platform: string | null }`: one role name per scope.
  - `tenantId`: the site, which is always `DEPLOYMENT_TENANT_ID`.
  - Session proof: `authTime` (epoch seconds), `amr` (RFC 8176 values), `sessionClock?`, `sessionEpoch?`.
  - Account state, read fresh on each request: `twoFactorArmed`, `authenticatorArmed`, `verified`, `analyticsConsent?`.
  - `tokenRules?`: present only for personal-token requests.
- **`CredentialKind`**: `'session' | 'api_key' | 'personal_token'`. It is also the `kind` label on refused-credential metrics and audit lines. `getAuth` is the only writer of the request's credential kind.
- **`SessionClock`**: `lastActiveAt` and `startedAt` dates, which the idle and lifetime countdowns run from.
- **`Caller`**: the union `TenantCaller | PlatformCaller`, discriminated on `scope`.
  - `TenantCaller`: `tenantId: string`.
  - `PlatformCaller`: `tenantId: null`.
  - Both carry optional `id`, a required `permissions: readonly string[]`, and the booleans `unrestricted` and `system`.
- **`CallerContext`**: what a service needs to know about the request. It includes a tenant-scope `caller`, an optional `actorRoleName` (the role name kept for the audit trail), and a credential id. The visible content cuts off partway through this interface.

## Relationships
- `src/kernel/permissions.ts` is the main producer of `Caller`. `callerForSubject` turns an `AuthContext`'s two role names into one `Caller` per key. `callerInScope` caps the owner's rules to `tokenRules` and applies the authenticator requirement. `audienceOf` uses `verified`, and `keysInScope` handles a `null` tenant role. It also defines `SYSTEM_ACTOR` and `holdsEveryDeclaredRule`, which feed `system` and `unrestricted`.
- `src/infrastructure/http/request.ts` builds a `CallerContext` from a live request via `callerContextOf` and `tenantCallerContextOf`. It also holds `STRANGER`.
- `src/kernel/authentication.ts` (`getAuth`) resolves the `AuthContext` and writes the request's credential kind.
- `src/infrastructure/observability/audit.ts` reads `unrestricted`, `system`, `actorRoleName` and the credential id for `actorRole`, `actorRoleName` and `actorCredentialId`. It reads them from `Caller` and `CallerContext` because `infrastructure` may not import `kernel`.
- `src/infrastructure/observability/analytics/index.ts` uses `CallerContext`, including `analyticsConsent`, for `emitAnalyticsEvent`'s consent gate.
- `src/kernel/middlewares/authorizations.ts` and `src/kernel/access/query.ts` are kernel-side consumers of these types. `src/kernel/ability.ts`, `src/kernel/translation.ts`, `src/globals.d.ts`, the rate-limit middleware, `forbidden.ts` and `security-events.ts` are also graph neighbors. The visible content does not show how they use these types.
- `scripts/contracts/permission-security.ts` and `scripts/docs/generate-role-matrix.ts` are tooling neighbors. They relate through the scope and permission vocabulary, but the visible content does not show how they use this file.

## Notes
- `scope` and `permissions` are required on `Caller` so that it fails closed. An anonymous request is a value built with `anonymousCaller()`, not a gap to handle.
- Narrowing on `scope` proves `tenantId` is a `string` or `null`, so no runtime check or `!` is needed.
- A request acts in exactly one scope. Rules are never answered from the other scope's role.
- Role names are renameable data and keys are code. Decisions come from the keys that `callerForSubject` derives, never from role names directly.
- `email`, `username`, `roles` and `imageUrl` are identity, not permission. `Caller` omits them so authorization rules cannot read them.
- `tenantId` is read from the account and never from a request parameter.
- `CallerContext.caller` is always tenant scope. Platform work resolves its own caller per key in the guard.
- A service tier never sees a `Request`. `CallerContext` is passed explicitly rather than read from `AsyncLocalStorage`, so a missing one is a compile error.
- `analyticsConsent` is absent until the account has answered once.
