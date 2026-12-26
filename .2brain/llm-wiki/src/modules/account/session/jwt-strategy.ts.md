---
source: src/modules/account/session/jwt-strategy.ts
source_sha256: d52f189cd77ebe90fc5b41d4ff8732425f36198de4f7f5861354a73837b85be2
context_sha256: 51342565d1db4ecfad23157d13094edd2724a0d2871abf76188fd5dd0422e04b
generated_at: 2026-12-25T00:03:52.777477+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/jwt-strategy.ts

## Purpose
Adapter for the `jwt` session mode: a 10-minute access JWT held in client memory, plus a rotating refresh token in an HttpOnly cookie, with one `sessions` row per refresh token. Signing, rotation and reuse detection live in `./jwt.ts`. This file puts them behind the `SessionStrategy` interface, so code above it doesn't know tokens are involved.

## Key elements
- `mintSession`: mints a refresh token through a supplied `mint` function (`startSession` for a login, `continueSession` for a re-mint). It then sets the session cookie and exchanges the refresh token for an access token. Returns `{ issued: { token }, refreshToken }`. If the access-token step fails with a `TokenRejection` whose reason is `revoked`, it throws `StaleProofError`.
- `cookieMaxAgeOf`: when there is a remember tier and the continued session has an `expiresAt`, the cookie lasts the remaining time (minimum 1000 ms). Otherwise it uses `getCookieMaxAgeMilliseconds(remember)`. `undefined` stays a browser-session cookie.
- `retireRefreshToken`: deletes the row of the refresh token a re-mint replaced (`removeByHash`). It does nothing if no token was presented. Failures are logged as warnings, not raised.
- `retireRestOfFamily`: after a re-proof, deletes every row of the family except the successor (`removeFamilyExcept`). Failures are logged, not raised.
- `retirePresentedSession`: ends the whole family of the presented refresh token (`removeFamilyByHash`) when a sign-in happens on top of a live session. Failures are logged, not raised.
- `snapshotOf`: builds a `SessionSnapshot` (remember tier, plus `familyId`, `startedAt` and `expiresAt` when a live `jwt` row of the same user is found) so a re-mint continues the session. It must be read before the change that ends the session, because a password change deletes the row.
- `sessionRowOf`: finds the row a change continues. It uses the refresh cookie's own row. When `followBearer` is set, it falls back to the newest live row of the family named by the access token's `sid`. A token that fails verification (`TokenRejection`) yields `undefined`.
- `resolveWith(verify)`: builds a claims resolver in the port's `Resolution` shape. A `TokenRejection` becomes `{ miss: reason }`, a resolved user becomes `{ ok }`, and any other error (an outage) still rejects.
- `resolveBearer`: verifies the access token, then resolves the proof only if the session family named by `sid` is still alive (`resolveInLiveFamily`). It accepts `ResolveOptions`.
- `watchRefreshCookie`: resolves the refresh cookie of an SSE stream through `verifyRefreshWithRow`. It returns `{ context, recheck }`. The recheck follows the token's family rather than the token itself, because the next rotation supersedes the token. It runs with `{ passive: true }`.

## Relationships
- **`./jwt`**: supplies token minting, verification, rotation and the `TokenRejection` / `TokenData` types.
- **`../repository`** (`sessionRepository`): row lookup and deletion by hash or family (`findByHash`, `findLiveFamilyRow`, `removeByHash`, `removeFamilyExcept`, `removeFamilyByHash`).
- **`./strategy`**: defines `SessionStrategy`, `SessionRequest`, `SessionSnapshot` and `IssuedSession`.
- **`./cookies`**, **`./config`**: `createSessionCookie` sets the refresh cookie, and `getCookieMaxAgeMilliseconds` gives the tier's cookie length.
- **`@kernel/cookies`**: `readSessionCookie` and `bearerOf` extract the credentials from a request.
- **`@kernel/authentication`**: provides the `Resolution` and `StreamWatch` types.
- **`./auth-context`**: `resolveProof` turns claims (`auth_time`, `amr`, `session_epoch`) into an `AuthContext`.
- **`./family-liveness`**: `resolveInLiveFamily` checks that the session family is still alive.
- **`./mint-guard`**: `StaleProofError`.
- **`./listing`**, **`./session-id`**: imported (`listSessions`, `looksLikeSessionId`). Their use is in the part of the file not shown here.
- **`@infrastructure/security/hash-token`**: `hashToken` is applied to refresh tokens before repository lookups and deletions.
- **`@infrastructure/adapters/logger`**: used to log the non-fatal cleanup failures.
- **`src/modules/account/tests/unit/jwt-strategy.test.ts`**: the unit tests for this file.

## Notes
- Cleanup of replaced sessions (`retire*`) is best-effort. The new session already exists, so a failure leaves the old one to expire on its own schedule.
- `followBearer` is deliberately not used for changes that end every session (such as a factor change), so the token the request was sent with dies along with the rest.
- Resolvers separate a bad token (`{ miss }`) from an outage (a rejected promise), so callers can tell "your token is bad" from "we are down".
- A stream recheck is marked `passive`, meaning it is not the person acting.
