---
source: src/modules/account/session/auth-context.ts
source_sha256: d60bea53d152d0f0632b895a70e8dbc3464c4ccb7554eacee824fab7044f8d52
context_sha256: 01c4bd0e08e950d8d6f10af7246aecb440684e2f32003edbc889aae2642954b1
generated_at: 2026-12-14T11:25:49.325964+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/auth-context.ts

## Purpose
Turns a session's proof (`authTime` plus `amr`) into the `AuthContext` that guards read. It holds the part of request resolution shared by both session modes (cookie and JWT). Each mode decides how a credential becomes a proof. This file decides what the proof means: whether the account may still sign in, whether the session epoch has passed the proof, and which roles the account holds now.

## Key elements
- **`SessionProof`** (interface): `authTime` is the epoch seconds of the last real proof. It is copied forward on a refresh and renewed only by reauth. `amr` is a readonly list of RFC 8176 values saying how the proof was made.
- **`resolveProof(userId, proof)`**: returns `Promise<AuthContext | undefined>`.
  - It loads the account with `accountUserService.findAuthenticatableById`.
  - It returns `undefined` if the account is not found or `predatesSessionEpoch(proof.authTime, user.tokensValidAfter)` is true.
  - Otherwise it fetches roles with `accessService.rolesOf(user.id, DEPLOYMENT_TENANT_ID)` and builds the context.
  - The context fields are:
    - `id`, `email`, `username`, `imageUrl`, `roles`
    - `tenantId` (always `DEPLOYMENT_TENANT_ID`)
    - `authTime`
    - `amr` (copied)
    - `twoFactorArmed`
    - `authenticatorArmed`
    - `verified`
    - `analyticsConsent`, included only when `analyticsConsentAt` is set

## Relationships
- **`src/modules/users/friends/account.ts`**: exports `accountUserService`, whose `findAuthenticatableById` supplies the user record.
- **`src/modules/access/index.ts`**: exports `accessService`, whose `rolesOf` supplies the roles.
- **`src/kernel/access/tenant.ts`**: provides `DEPLOYMENT_TENANT_ID`, used as the tenant for the role lookup and as the context's `tenantId`.
- **`src/modules/account/domain/epoch.ts`**: `predatesSessionEpoch` implements the session-epoch check.
- **`src/types/auth-context.ts`** (re-exported through `@types`): defines the `AuthContext` type that is returned.
- The cookie-strategy and JWT-strategy files in this directory are the session modes this file serves. This file imports nothing from them.

## Notes
- It uses the scoped lookup, not `findById`. A deactivated or soft-deleted account therefore stops authenticating on its next request.
- A proof older than the epoch gives the same `undefined` as an unknown account, so callers cannot tell the two apart.
- Roles come only from stored memberships, with no fallback. The user document has no `role` field. `null` means no role in that scope.
- Roles, the two-factor and authenticator flags, `verified` and `analyticsConsent` are read fresh on every resolution. Changes apply on the next request whatever the session carries.
- `analyticsConsent` is left out until the account has answered. A pre-sign-in banner choice can still count, but it never overrides a stored answer.
- `tenantId` is a fixed constant and is never taken from the request.
