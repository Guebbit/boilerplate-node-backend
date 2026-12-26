---
source: src/modules/account/session/account-view.ts
source_sha256: 5c44d573092e27745406a03b9a22afbe8d37a4e2caf9303ca8a534d6c8b7e943
context_sha256: d9997e280a7560f14d34eb376c21777b011db07431b1399d7a1d1f65704cdeff
generated_at: 2026-12-25T00:02:51.349035+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/account-view.ts

## Purpose
Builds what a session answer carries beyond its credential: the caller's CASL abilities (packed for the wire), the idle clock, and on sign-in the account itself, so clients need no follow-up read. It also lets other modules contribute members to the account answer. The client's copy of the abilities only decides what to render. Every request is re-evaluated server-side.

## Key elements
- `modelVersion` — fingerprint of `PERMISSION_RULES` ids via `permissionModelVersion`. It changes when the rule set changes, not when a role is edited. Reordering the same set leaves it unchanged.
- `rulesFor` (internal) — runs `buildAbility` for one resolved caller and packs the rules with CASL's `packRules`.
- `abilitiesOf` (internal) — returns the `Abilities` object:
  - separate `tenant` and `platform` packed rule lists, built with `callerInScope`;
  - `tenantId`, present only if the caller has one;
  - `grantableRoles('tenant', …)`;
  - `secondFactorRequired` from `staffRoleWithheld`;
  - `version`.
- `activityOf(context)` (exported) — builds `SessionActivity`:
  - Always returns `lastActiveAt` (now).
  - Adds `idleTimeoutSeconds` and `idleRemainingSeconds` when an idle limit applies.
  - Adds `lifetimeRemainingSeconds` when a staff cap applies.
  - A personal-token caller (`context.tokenRules`) gets only `lastActiveAt`.
  - With no `sessionClock`, both countdowns start full.
- `secondsUntil` (internal) — whole seconds, rounded down and floored at 0.
- `AppModule.accountView` — a module augmentation of `@kernel/registry`. It is an optional `(userId) => Promise<AccountViewPart>` hook through which modules add members to `AccountView`.
- `AccountViewPart` / `BaseAccountKeys` — types that stop a module from setting the base `Account` keys, `abilities` or `activity`.
- `setAccountViews(registered)` — replaces the list of module hooks. Per its doc comment, it is called once at boot from the account module's `onRegistered`, and tests call it to install or reset fixtures.
- `accountViewOf(user, context)` — builds the `GET /account` answer. It merges the base account, `abilities` and `activity` with every module's part.
- `abilitiesOfUser(userId)` — resolves the owner and returns fresh abilities for a refresh. It returns `undefined` if the account may no longer authenticate.
- `withAccountView(issued, userId, proof)` — attaches the account view to a freshly minted session as `AuthTokens`. It returns the bare credential if the context or user cannot be found.

## Relationships
- `@kernel/ability` supplies `buildAbility`. `@kernel/permissions` supplies `callerInScope`, `permissionModelVersion`, `staffRoleWithheld` and `PERMISSION_RULES`.
- `@kernel/registry` supplies `AppModule`, which this file extends with `accountView`.
- `@modules/access` supplies `grantableRoles`, the same rule the user-write 409 uses.
- `./idle` supplies `idleLimitMilliseconds` and `staffCapEndsAt`.
- `./auth-context` supplies `resolveOwner` and `resolveProof`, which produce the `AuthContext`.
- `@modules/users/friends/account` supplies `accountUserService` (`toAccount`, `findByIdWithPendingEmail`).
- `./strategy` supplies the `IssuedSession` type.
- `src/modules/account/module.ts` is, per the doc comment, where `setAccountViews` is called at boot.
- The header names `GET /account`, the sign-in answers (login, its second step, restore) and refresh as users. The neighboring controllers (`get-account`, `get-refresh-token`, `post-login`, `post-login-2fa`, `post-login-restore`) are the matching endpoints. `post-email-change` and `post-session-touch` are also neighbors, but this file does not show how they use it.

## Notes
- `Object.assign` merges module parts without regard to order, because the types guarantee they only add members the base answer lacks.
- A rejecting module `accountView` fails the whole answer.
- Both scopes' rules are shipped as separate lists, because the permission model does not let one scope satisfy the other.
- The `packRules(...) as PackedRules` cast only narrows. The OpenAPI contract cannot express CASL's tuple type.
- Countdowns round down, so a client's countdown never outlasts the server's.
