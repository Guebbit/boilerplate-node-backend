---
source: src/types/auth-context.ts
source_sha256: 5dc5667b817272e45cc20d99e661c672607c71453e005df2ce5d57c512a01992
context_sha256: a9298612719a8d992cdfef967da92ecb404636b8576e7c843e4999157bc5ccd1
generated_at: 2026-12-14T12:46:45.639988+00:00
model: claude-code:claude-sonnet-5-5
---

# src/types/auth-context.ts

## Purpose
Type-only module defining who is making a request (`AuthContext`), what an authorization rule may safely read about them (`Caller`), and what a service reads about the request that carried them (`CallerContext`). It decouples HTTP/auth flow from Mongoose document internals: controllers, middleware and the `@kernel` resolver port depend on these types, never on `UserDocument`.

## Key elements
- **`AUTHORIZATION_SCOPES` / `AuthorizationScope`**: re-exported from `@api/permission-vocabulary`. They are generated from the `scopes:` of `shared/authorization-keys.generated.yaml`, so the YAML is the only place the scopes are spelled.
- **`AuthContext`**: the resolved caller, used both as the kernel resolver's answer and as the transport-safe shape threaded through the request.
  - Fields: `id`, `email`, `username`, `tenantId`, optional `imageUrl`.
  - `roles: { tenant: string | null; platform: string | null }` holds one role name per scope.
  - Session and proof fields: `authTime` (epoch seconds, from the token's `auth_time` claim), `amr` (RFC 8176 values).
  - Per-request account flags: `twoFactorArmed`, `authenticatorArmed`, `verified`, optional `analyticsConsent`.
  - Optional `sessionClock`.
- **`SessionClock`**: holds `lastActiveAt` and `startedAt`, the two stamps a session's idle and lifetime countdowns run from.
- **`Caller`**: the union `TenantCaller | PlatformCaller`, discriminated on `scope`. It is the authorization-decision view of a caller.
  - **`TenantCaller`**: `scope: 'tenant'`, `tenantId: string`, optional `id`, `permissions`, `unrestricted`, `system`.
  - **`PlatformCaller`**: `scope: 'platform'`, `tenantId: null`, with the same other fields.
  - `unrestricted` means the caller holds every key the scope declares. `system` means the caller is `SYSTEM_ACTOR`.
- **`CallerContext`**: what a service needs to know about the originating request, built once in the controller and passed down.
  - `caller` is always tenant scope.
  - Optional `actorRoleName`, `actorCredentialId`, `ip`, `userAgent`, `host`, `requestId`, `clientRequestId`.
  - The file also documents a `locale` field, the language negotiated from `Accept-Language`, but the text I have cuts off before the field itself.

## Relationships
- **`src/infrastructure/http/request.ts`**: contains `callerContextOf` / `tenantCallerContextOf`, which build a `CallerContext` from a live request. It also holds `STRANGER`. These stay there because they are HTTP work, not types.
- **`src/kernel/permissions.ts`**: holds `callerForSubject`, `anonymousCaller()`, `keysInScope`, `callerInScope`, `audienceOf`, `holdsEveryDeclaredRule` and `SYSTEM_ACTOR`. Together these turn an `AuthContext`'s role names into a `Caller` and compute `unrestricted` and `system`.
- **`src/kernel/authentication.ts`**: the resolver side that answers with an `AuthContext`.
- **`src/kernel/middlewares/authorizations.ts`** and **`src/kernel/access/query.ts`**: authorization code that consumes `Caller`. The file names `resolveConditions` as dropping a rule when the id is `undefined`.
- **`src/infrastructure/observability/audit.ts`** (and likely `forbidden.ts` and `security-events.ts`): read `CallerContext`. The audit trail uses `actorRole`, `actorRoleName` and `actorCredentialId`. `system` and `unrestricted` are precomputed because `infrastructure` may not import `kernel`.
- **`src/kernel/translation.ts`**: related to the `CallerContext` locale concern.
- **`src/kernel/ability.ts`**, **`scripts/contracts/permission-security.ts`**, **`scripts/docs/generate-role-matrix.ts`**, **`src/globals.d.ts`** and **`src/infrastructure/http/middlewares/rate-limit.ts`**: graph neighbors that reference these types, but the shown content does not describe how.

## Notes
- **Fail-closed design**: `Caller.scope` and `permissions` are required. An anonymous request is a value built with `anonymousCaller()`, not a missing one.
- **One scope per request**: a person can hold a tenant role and a platform role. A request acts in only one scope, and `callerForSubject` picks it by the key being checked.
- **Roles are data, keys are code**: role names are renameable, so nothing decides from `roles` directly. They are converted to keys first. `actorRoleName` is kept only for audit display.
- **Account flags**: `twoFactorArmed`, `authenticatorArmed`, `verified` and `analyticsConsent` are read fresh from the user document on every request. `verified` determines `customer` vs `unverified`.
- **Staff roles**: a staff role grants nothing while `authenticatorArmed` is `false`.
- **Fresh auth**: `authTime` is carried from the token and never derived here. `requireFreshAuth` is its consumer.
- **Analytics consent**: `analyticsConsent` is carried through to `CallerContext` for `emitAnalyticsEvent`'s own gate.
- **Tenant source**: `tenantId` comes from the account, never from a request parameter, so a cross-tenant read cannot be expressed by accident.
- **No ALS**: `CallerContext` is passed explicitly rather than read from `AsyncLocalStorage`, so a missing one is a compile error.
- **`actorCredentialId`**: it is set for api-key requests and never for human sessions. On a refusal, the guard may set it to the presented key, and only when its secret was right. That context never reaches a rule.
