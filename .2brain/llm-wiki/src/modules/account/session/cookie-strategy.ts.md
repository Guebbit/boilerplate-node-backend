---
source: src/modules/account/session/cookie-strategy.ts
source_sha256: e097d615083e6bd33415ee916bda6434ee35984f833ef344826e12ef6c006bbf
context_sha256: ac20bf2790b88e85f8ac69789e92dff5f08ab236563a748c8c20769d524a67b1
generated_at: 2026-12-25T00:03:17.741582+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/cookie-strategy.ts

## Purpose
Implements the `cookie` session mode. Each sign-in creates one `sessions` row keyed by the sha256 of a random session id. Browsers carry the id in an HttpOnly `__Host-session` cookie. Other clients receive it as a `ses_…` token and send it as `Authorization: Bearer`. There is no signing key, refresh or rotation race, and logout is a row delete.

## Key elements
- `USE_STAMP_INTERVAL_MS` / `stampDue` – limit `lastUsedAt` writes to at most once a minute per session.
- `rememberOf` – converts a row's stored `remember` value back into a `RememberTier`. It returns `undefined` for a browser-session login.
- `storeSession` – inserts a new row and returns the plaintext id and expiry.
  - Only the `hashToken(id)` is stored. `authTime` is saved in seconds.
  - A replacement inherits `familyId`, `startedAt`, `expiresAt` and `device`. A first session starts a new family.
  - It calls `recordActivity` after the insert.
- `deliver` – returns `{ sessionToken }` for the `bearer` transport. Otherwise it sets the session cookie, which persists until the session's expiry only for remembered sessions.
- `credentialOf` / `transportOf` – read the presented credential (a `ses_…` bearer, else the cookie) and decide whether a replacement goes back as a bearer or a cookie.
- `snapshotOf` – reads the caller's own `cookie`-mode row, if it belongs to the same user. It returns the remember tier, family, start, expiry and device. It returns `{}` when there is no such row.
- `replaceSession` – re-checks the user and calls `assertProofCurrent`. It stores the successor first and deletes the old row second. A delete failure is logged as a warning and the new session is still returned, so a failure leaves two sessions rather than none.
- `retirePresentedSession` – on a fresh sign-in, removes the presented session's whole family. It logs and swallows failures.
- `findLiveRow` – looks up a row by id hash and returns a `Resolution`:
  - `malformed` for a bad id shape.
  - `revoked` for an id that looks like a JWT, an unknown id, or a row from another mode.
  - `expired` for an expired row.
  - `ok` with the row otherwise.
- `resolveRowProof` – turns a row's `authTime`, `amr` and `epoch` into an `AuthContext` through `resolveProof`. It returns `undefined` if the account can no longer sign in or the epoch has passed.
- `resolveSession` – resolves an id to the caller. Staff sessions idle past their limit (`hasIdledOut`) end their whole family and answer `idle`. Staff sessions past the absolute cap (`hasOutlivedStaffCap`) end their family and answer `expired`. `passive` requests are never counted as activity. The rest of the function is beyond the visible portion of the source.

## Relationships
- `@kernel/cookies` supplies `bearerOf` and `readSessionCookie`. `@kernel/authentication` supplies the `Resolution` and `StreamWatch` types.
- `../repository` (`sessionRepository`, `SessionRow`) handles all persistence: insert, find by hash, remove by hash, remove family.
- `hash-token` hashes ids. `logger` records the swallowed retire failures.
- `./cookies` (`createSessionCookie`) writes the cookie. `./config` (`getExpiryTimeMilliseconds`) gives the tier-based expiry.
- `./auth-context` (`resolveProof`) builds the `AuthContext`.
- `./idle` provides the staff idle and cap checks.
- `./activity` (`recordActivity`) is called after a session is stored.
- `./mint-guard` provides `assertProofCurrent` and `assertSecondFactor`.
- `./family-liveness` (`resolveInLiveFamily`), `./listing` (`listSessions`) and `./device-label` (`describeDevice`) are imported. Their use is not visible in the shown portion.
- `./session-id` supplies `newSessionId`, `looksLikeSessionId` and `looksLikeJwt`. `./strategy` supplies the `SessionStrategy` contract and related types.
- `@domain-primitives/time` supplies `MINUTE_MS`. `accountUserService` is used to load the user on replacement.

## Notes
- `authTime` is set at login and renewed only by `POST /account/reauth`, never by use. Step-up therefore behaves as in `jwt` mode.
- The id is replaced on every re-proof, but the session's public id (`familyId`), sign-in time and absolute expiry are kept.
- A JWT presented in cookie mode is reported as `revoked` (stale after a mode switch) rather than `malformed`.
- Session-replacement ordering is deliberately store-first, so a failure leaves two sessions rather than none.
- An unremembered session's cookie is a browser-session cookie, but its server-side limit is still the `short` tier.
