---
source: src/modules/account/session/auth-context.ts
source_sha256: f9e9437892e64423797aa181f914bb86125d6c3d7f65a68db5dc788dd46248e4
context_sha256: 98042c1f7b5df771f4d76d4694779d6d3bb5ca08db187063d16e6cfdb779a575
generated_at: 2026-12-25T00:03:06.289423+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/auth-context.ts

## Purpose
Turns a session's proof ("proved itself at `authTime` as `amr`, under session epoch `epoch`") into the `AuthContext` that guards read. It holds the half of request resolution shared by both session modes (cookie and JWT). The mode only decides how a credential becomes a proof. This file decides what the proof means: whether the account may still authenticate, whether the epoch is still current, and which roles it holds now.

## Key elements
- `SessionProof` (interface): `authTime` (epoch seconds of the last real proof, copied forward on refresh and renewed only by reauth), `amr` (RFC 8176 values), and `epoch` (the account's session epoch in ms, or `undefined` if the row has none).
- `contextOf(user, proof)` (private): builds the `AuthContext`.
  - Roles come fresh from `accessService.rolesOf(user.id, DEPLOYMENT_TENANT_ID)`, with no fallback.
  - `tenantId` is always `DEPLOYMENT_TENANT_ID`.
  - `twoFactorArmed`, `authenticatorArmed` and `verified` are derived from the user document on every call.
  - `analyticsConsent` is included only once `analyticsConsentAt` is set.
- `resolveProof(userId, proof)`: loads the account with `findAuthenticatableById`. It returns `undefined` if the account is missing or `sessionEnded(proof.epoch, user)` is true. Otherwise it returns the context plus `sessionEpoch: proof.epoch`.
- `resolveOwner(userId)`: the context for a personal token's owner. It uses the same builder with `authTime: 0` and no `amr`, and has no epoch check and no `sessionEpoch`.
- `sessionIsCurrent(userId, epoch)`: returns a boolean for whether the account may still authenticate and still holds that epoch. A credential's maker calls it again after its insert, to catch a session that ended mid-flight.

## Relationships
- `src/modules/access/index.ts` is the `@modules/access` entry point; this file imports `accessService` from it and uses it to read roles.
- `src/kernel/access/tenant.ts` supplies `DEPLOYMENT_TENANT_ID`, the fixed tenant.
- `src/modules/account/domain/epoch.ts` provides `sessionEnded`, which decides whether a session's epoch is still held.
- `src/modules/account/session/cookie-strategy.ts` and `src/modules/account/session/jwt-strategy.ts` are the two session modes the header describes. They turn a credential into a `SessionProof` for this file to resolve.
- `src/modules/personal-tokens/services/resolver.ts` is on the personal-token path that `resolveOwner` serves. The kernel then overrides the proof so a token never counts as a login.
- `sessionIsCurrent` is the post-insert recheck for credential makers such as `src/modules/api-keys/services/api-keys.ts` and `src/modules/personal-tokens/services/personal-tokens.ts`.

## Notes
- Lookups use the scoped `findAuthenticatableById`, not `findById`. A deactivated or soft-deleted account stops authenticating on its next request.
- An ended session epoch is refused the same way as an unknown account, so downstream code cannot tell them apart.
- `resolveOwner` skips the epoch check on purpose: a token outlives every session, and only the owner's account state decides.
- Roles, factor flags, `verified` and consent are read fresh on every resolution, not stored in the session. Withdrawing consent or arming a factor therefore applies to the very next request.
- The user document has no `role` field of its own. Role assignment lives in the stored memberships.
