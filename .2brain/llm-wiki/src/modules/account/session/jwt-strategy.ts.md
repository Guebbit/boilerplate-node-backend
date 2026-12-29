---
source: src/modules/account/session/jwt-strategy.ts
source_sha256: f7b1ce916f620e3152c858a97e8e8c2045fe96385492bfcfbde1859d60ec722d
context_sha256: 51342565d1db4ecfad23157d13094edd2724a0d2871abf76188fd5dd0422e04b
generated_at: 2026-12-29T06:25:51.278795+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/jwt-strategy.ts

## Purpose
Adapter for the `jwt` session mode. It implements the {@link SessionStrategy} port using a short-lived (10-minute) access JWT held in client memory and a rotating refresh token in an HttpOnly cookie, with one `sessions` row per refresh token. Signing, rotation and reuse detection live in `./jwt.ts`. This file puts them behind the strategy interface so code above it doesn't know tokens are involved.

## Key elements
- `mintSession` – calls the supplied mint function (`startSession` for a login, `continueSession` for a re-mint) to get a refresh token. It sets the session cookie, then exchanges the refresh token for an access token. It returns `{ issued: { token }, refreshToken }`. If the access-token step fails with a `TokenRejection` whose reason is `revoked`, it throws `StaleProofError`.
- `cookieMaxAgeOf` – cookie lifetime. A remembered, continued session gets what is left of its expiry (minimum 1000 ms). Otherwise it uses `getCookieMaxAgeMilliseconds(remember)`. `undefined` stays a browser-session cookie.
- `retireRefreshToken` – deletes the single replaced refresh row by token hash. It does nothing if no token was presented. Failures are logged as warnings, not raised.
- `retireRestOfFamily` – after a re-proof, removes every row in the family except the successor (`removeFamilyExcept`). Failures are logged, not raised.
- `retirePresentedSession` – ends the whole family of the presented refresh cookie when a sign-in happens on top of a live session. Failures are logged, not raised.
- `snapshotOf` – builds a `SessionSnapshot` from the caller's session: remember tier, plus `familyId`, `startedAt` and `expiresAt` when a live `jwt` row belonging to the user exists. It must be read before the change that ends the session, because a password change deletes the row.
- `sessionRowOf` – finds the row a change continues. It uses the refresh cookie's row. Only when `followBearer` is set does it fall back to the newest live row of the family named by the access token's `sid`. A token that fails verification (`TokenRejection`) yields `undefined`.
- `resolveWith(verify)` – builds a token resolver that returns the port's `Resolution` shape. A `TokenRejection` becomes `{ miss: reason }`, success becomes `{ ok }` via `resolveProof`, and any other error (an outage) is rethrown.
- `resolveBearer` – verifies an access token, then resolves within the live session family via `resolveInLiveFamily`. It uses the token's `sid`.
- `watchRefreshCookie` – resolver for an SSE stream authenticated by the refresh cookie. It verifies with `verifyRefreshWithRow` and returns `{ context, recheck }`. The recheck follows the token's family, not the token, so it survives the next rotation. It runs with `{ passive: true }`.

The rest of the file is not shown here, so the exported strategy object and its methods aren't documented on this page.

## Relationships
- `src/modules/account/session/jwt.ts` – supplies token minting (`startSession`, `continueSession`, `createAccessToken`), verification (`verifyAccessToken`, `verifyRefreshToken`, `verifyRefreshWithRow`), `rememberOfRefreshToken`, `TokenRejection` and `TokenData`.
- `src/modules/account/session/strategy.ts` – defines `SessionStrategy`, `IssuedSession`, `SessionRequest` and `SessionSnapshot`.
- `src/modules/account/repository.ts` – `sessionRepository` (`removeByHash`, `removeFamilyExcept`, `removeFamilyByHash`, `findByHash`, `findLiveFamilyRow`) and the `SessionRow` type.
- `src/modules/account/session/cookies.ts` – `createSessionCookie`. `src/modules/account/session/config.ts` – `getCookieMaxAgeMilliseconds`.
- `src/modules/account/session/mint-guard.ts` – `StaleProofError`, thrown when the account's sessions ended mid-mint.
- `src/modules/account/session/auth-context.ts` – `resolveProof` builds the `AuthContext` from the claims.
- `src/modules/account/session/family-liveness.ts` – `resolveInLiveFamily` checks that the session family is alive.
- `src/modules/account/session/listing.ts` and `src/modules/account/session/session-id.ts` – `listSessions` and `looksLikeSessionId` are imported. Their use is in the part of the file not shown.
- `src/kernel/cookies.ts` – `bearerOf` and `readSessionCookie`. `src/kernel/authentication.ts` – the `Resolution` and `StreamWatch` types.
- `src/infrastructure/security/hash-token.ts` – `hashToken`, so only hashes are looked up or deleted. `src/infrastructure/adapters/logger.ts` – warnings for non-fatal cleanup failures.
- `src/modules/account/tests/unit/jwt-strategy.test.ts` – unit tests for this file.

## Notes
- Cleanup helpers (`retire*`) deliberately swallow and log errors, because the new session already exists. A leftover old row just expires on its own.
- Resolvers separate "token is bad" (`{ miss }`) from "we are down" (rejection), so callers can tell them apart.
- A factor change that ends all sessions does not use the bearer fallback in `sessionRowOf`, so the token it was sent with dies with the rest.
