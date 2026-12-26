---
source: src/modules/account/session/jwt.ts
source_sha256: 1c8184e8e8ff3268e697a3fb24fa697101013ac8a6735b0fe076123d0c740034
context_sha256: ef335d62491e634c76023490eb946dee37e1947e87d0a08e2128ed8747d5c38a
generated_at: 2026-12-25T00:04:13.248000+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/jwt.ts

## Purpose
Creates and verifies the application's JWTs (access and refresh tokens) on top of `jose`. Secrets, key rings, TTLs, issuer and audiences come from `./config`, which owns the policy. This file defines the token claim shape and the verification pipeline. It also touches stored refresh-token rows through the session repository.

## Key elements
- **`TokenData`**: the claims every token carries beyond the registered ones. These are `sub`, `auth_time`, `amr`, `session_epoch` and an optional `remember` tier. Access tokens also carry `sid` and `client_id`.
- **`AccessTokenData`**: `TokenData & { sid: string }`.
- **`FIRST_PARTY_CLIENT_ID`**: `'first-party'`, the only `client_id` issued for access tokens (RFC 9068).
- **`RotatedSession`**: what a rotation returns to the controller. It holds `userId`, `accessToken`, `refreshToken` and `refreshMaxAgeMs`. `refreshMaxAgeMs` is `undefined` for browser-session logins so the cookie stays a session cookie.
- **`carriedClaims`**: copies `sub`, `auth_time`, `amr`, `session_epoch` and `remember` (only if set) from one token to the next.
- **`TOKEN_TYPE_HEADER`**: `typ` header per kind, `at+jwt` for access and `rt+jwt` for refresh.
- **`AUDIENCE_OF`** and **`REQUIRED_CLAIMS`**: per-kind audience getters and required registered claims. Access tokens also require `client_id`.
- **`TokenRejection`**: an error carrying a `ResolveMissReason`. It marks refusals the caller can act on, which the resolver turns into a `{ miss }` answer.
- **`rejectionOf`**: maps jose errors to `TokenRejection`:
  - expired → `expired`
  - bad signature → `invalid_signature`
  - wrong `typ` or any other jose error → `malformed`
  - non-jose errors are rethrown as-is
- **`carriesTokenClaims`**: type guard that checks the verified payload's shape. Access tokens must also have a string `sid`.
- **`ringKeyLookup`**: resolves the HMAC key for the token's `kid` via `keyForId`. An unknown or missing `kid` is rejected as `invalid_signature`.
- **`verifyAgainstRing`**: runs `jwtVerify` with HS256 pinned, `typ`, `iss`, `aud` and `requiredClaims`, then checks the claim shape.
- **`verifyAccessToken`**: a stateless access-token check against the access ring.
- **Refresh-token verification**: documented as a JWT check plus a DB lookup that rejects with `revoked` unless the token is a live session row. Its body is not visible here.

The imports show that the file also handles signing and rotation. They bring in `SignJWT`, `randomUUID`, `hashToken`, `sessionRepository` and the expiry, grace-window and reuse-detection-window config getters. The implementations are not shown here.

## Relationships
- **`./config`**: supplies rings, audiences, issuer, expiry times, the rotation grace period and the reuse-detection window.
- **`./key-ring`**: `keyId` and `keyForId` handle `kid` selection and lookup.
- **`@kernel/authentication`** (`src/kernel/authentication.ts`): provides the `ResolveMissReason` type that `TokenRejection` uses.
- **`../repository`**: `sessionRepository` and `SessionRow` are used for stored refresh-token rows.
- **`@infrastructure/security/hash-token`**: `hashToken` is imported, presumably for the stored refresh tokens.
- **`@modules/users/friends/account`**: `accountUserService`.
- **`./strategy`**: `SessionSnapshot` type.
- **`../domain/epoch`**: `sessionEnded` relates to the `session_epoch` claim.
- **`./mint-guard`**: `assertProofCurrent` and `assertSecondFactor`.
- **`./auth-context`**: `resolveProof`.
- **`./family-liveness`**: `resolveInLiveFamily`.
- **`./activity`**: `recordActivity`.
- **`../services/revocation`**: `revokeFor`.
- **`@types`**: `RememberTier`.
- The neighbors `src/modules/account/session/jwt-strategy.ts`, `src/modules/account/services/refresh.ts` and `src/modules/account/controllers/get-refresh-token.ts` are in the graph. Their exact use of this file is not visible in the shown content.

## Notes
- Access and refresh tokens are kept apart by `typ`, `aud` and the `sid` requirement, even if their rings share a secret.
- A signature only proves who signed a token, so the claim shape is checked separately before anything reads the payload.
- `auth_time`, `amr`, `session_epoch` and `remember` are copied forward on every mint and rotation, never re-stamped from the clock. `sid` and `client_id` are stamped fresh on each access token and never carried forward.
- Only jose and key-lookup refusals become `TokenRejection`. Other errors, such as outages or bugs, stay plain rejections.
