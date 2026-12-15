---
source: src/modules/account/session/account-view.ts
source_sha256: 6b0a21714adbc22b952a427407b388b10d160853b8eb0aba9f0ea486b8129539
context_sha256: d9997e280a7560f14d34eb376c21777b011db07431b1399d7a1d1f65704cdeff
generated_at: 2026-12-14T11:25:35.738740+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/account-view.ts

## Purpose
Builds what a session answer carries beyond its credential: the caller's abilities (CASL rules packed for the wire), the idle/lifetime clock, and, on sign-in, the full account view, so clients need no follow-up read. The client's copy of the abilities only decides what to render. The server re-evaluates every request.

## Key elements
- `activityOf(context)` (exported): returns a `SessionActivity` with `lastActiveAt` (now). It adds `idleTimeoutSeconds` and `idleRemainingSeconds` when an idle limit applies to the caller's roles. It adds `lifetimeRemainingSeconds` when a staff lifetime cap applies. With no `sessionClock` on the context (a fresh sign-in), both countdowns start whole.
- `accountViewOf(user, context)` (exported): builds the `AccountView` for `GET /account`. It combines `accountUserService.toAccount`, `abilities` and `activity`, then merges in every registered module's `accountView(userId)` part with `Object.assign`.
- `abilitiesOfUser(userId)` (exported): returns `Abilities` for refresh answers, or `undefined` if the account may no longer authenticate. It calls `resolveProof` with a synthetic "now" `authTime` and empty `amr`.
- `withAccountView(issued, userId, proof)` (exported): wraps an `IssuedSession` into `AuthTokens` by adding `account`. If the context or user is gone, it returns the credential alone.
- `setAccountViews(registered)` (exported): replaces the module-level list of other modules' `accountView` hooks. The doc comment says it is called once at boot from the account module's `onRegistered`, and tests call it to install fixtures.
- `abilitiesOf` (internal): builds `Abilities` with separate packed `tenant` and `platform` rule lists, plus optional `tenantId`, `grantableRoles`, `secondFactorRequired` and `version`.
- `rulesFor` (internal): `packRules(buildAbility(caller).rules)`.
- `modelVersion` (internal): a fingerprint of the `PERMISSION_RULES` ids. It changes when rules change, not when a role is edited.
- `AppModule.accountView` (module augmentation of `@kernel/registry`): an optional hook, `(userId) => Promise<AccountViewPart>`.
- `AccountViewPart` (type): only keys of `AccountView` that the base answer doesn't fill. Base keys are typed `never`.

## Relationships
- **`@kernel/ability`**: `buildAbility` produces the rules that get packed.
- **`@kernel/permissions`**: provides `callerInScope`, `permissionModelVersion`, `staffRoleWithheld` and `PERMISSION_RULES`.
- **`@kernel/registry`**: its `AppModule` interface is augmented here with `accountView`.
- **`@modules/access`**: `grantableRoles('tenant', permissions)` fills `grantableRoles`. The comment says this is the same rule the 409 on user writes uses.
- **`./auth-context`**: `resolveProof` resolves the `AuthContext` for a user.
- **`./idle`**: `idleLimitMilliseconds` and `staffCapEndsAt` drive the activity clock.
- **`module.ts`** (account module): its `onRegistered` calls `setAccountViews`, per the doc comment.
- **Controllers**: per the module header, used by `GET /account`, login, login 2FA, login restore and refresh. These correspond to the `get-account`, `post-login`, `post-login-2fa`, `post-login-restore` and `get-refresh-token` controllers.
- **Other neighbors** (`post-email-change`, `post-session-touch`, `access/services/grants`): the file doesn't reference them directly.

## Notes
- The abilities are not authoritative on the client. They only drive rendering.
- Tenant and platform rules are kept as two separate lists on purpose. A client renders from both, but neither scope satisfies the other.
- `tenantId` is omitted, not `null`, when the caller has no tenant, because the contract has no nullable field.
- Modules' `accountView` parts must not set base keys, and the types enforce this. A part that rejects fails the whole answer. The base fields and module parts are disjoint, so merge order doesn't matter.
- The `packRules` result is cast to `PackedRules` because the OpenAPI contract can't express CASL's tuple type.
- Countdown seconds are rounded down, so a client's countdown never outlasts the server's.
