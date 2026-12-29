---
source: src/modules/account/session/account-view.ts
source_sha256: 7d54949bbe3d11f3b2242173bf1c4b03fcfafc254cdcdbb4d14b4e22606a36b5
context_sha256: 4a32bca15c7a923cbb35f800aa996310d7c247d59ddaac168b6e98909b3f7546
generated_at: 2026-12-29T06:24:51.094672+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/account-view.ts

## Purpose
Builds what a session answer carries beyond its credential: the caller's CASL abilities (packed for the wire), the idle clock, and, on sign-in, the full account view, so the client needs no follow-up read. It serves `GET /account`, the sign-in answers (login, its second step, restore) and refresh. The client's copy of the abilities only decides what to render. The server re-evaluates every request.

## Key elements
- `accountViewOf(user, context)` builds the `AccountView`. It spreads `accountUserService.toAccount(...)`, then adds `abilities`, `activity` and `unverifiedLockAt`. It then merges in each registered module's `accountView` part.
- `withAccountView(issued, userId, proof)` is the sign-in answer. It resolves the caller with `resolveProof` and loads the user with pending email. It returns `{...issued, account}`, or just `issued` if the account vanished.
- `abilitiesOfUser(userId)` returns fresh `Abilities` for a refresh, via `resolveOwner`. It returns `undefined` if the account may no longer authenticate.
- `activityOf(context)` returns `SessionActivity`: `lastActiveAt`, plus idle timeout and remaining seconds, plus lifetime remaining for a staff cap.
- `setAccountViews(registered)` replaces the list of module `accountView` parts. It is called once at boot and re-called in tests.
- `abilitiesOf` (internal) returns the tenant and platform rule lists. Both are packed with `packRules`. It also returns `tenantId`, `grantableRoles`, `secondFactorRequired` and `version`.
- `modelVersion` (internal) fingerprints `PERMISSION_RULES` ids via `permissionModelVersion`. It changes when rules change, not when a role is edited.
- `unverifiedLockOf` (internal) returns the date an unconfirmed account may be locked. It returns `undefined` unless `NODE_UNVERIFIED_DELETE_DAYS > 0`, the user is unverified and not staff, and the due date is in the future.
- Module augmentation adds an optional `accountView?: (userId) => Promise<AccountViewPart>` to `AppModule` in `@kernel/registry`.

## Relationships
- `@kernel/ability` (`buildAbility`) builds the ability whose rules are packed.
- `@kernel/permissions` provides `callerInScope`, `permissionModelVersion`, `staffRoleWithheld` and `PERMISSION_RULES`.
- `@kernel/registry` supplies `AppModule`, which this file extends with `accountView`.
- `@modules/access` supplies `grantableRoles`, the same rule the user-write 409 uses.
- `../config` supplies `accountConfig().NODE_UNVERIFIED_DELETE_DAYS`.
- `./auth-context` supplies `resolveOwner` and `resolveProof`.
- `./idle` supplies `idleLimitMilliseconds`, `isStaff` and `staffCapEndsAt`.
- `./strategy` supplies the `IssuedSession` type.
- `@modules/users/friends/account` supplies `accountUserService`.
- Per the neighbor list, the controllers (`get-account`, `get-refresh-token`, `post-login`, `post-login-2fa`, `post-login-restore`, `post-email-change`, `post-session-touch`) and `../module.ts` are connected to this file. The `module.ts` link is the `onRegistered` call to `setAccountViews`. This file doesn't show the controllers' call sites.

## Notes
- The two scopes' rules (tenant, platform) are kept as separate lists, because the permission model won't let either satisfy the other.
- `activityOf` returns only `lastActiveAt` when `context.tokenRules` is set (a personal token has no session). With no `sessionClock`, as on a fresh sign-in, it treats the session as brand new.
- `secondsUntil` rounds down so a client countdown never outlasts the server's.
- The `AccountViewPart` type forbids modules from setting base keys (`never`), so merge order doesn't matter. A rejecting module `accountView` fails the whole answer.
- `packRules(...) as PackedRules` only narrows the type. The contract can't express CASL's tuple.
