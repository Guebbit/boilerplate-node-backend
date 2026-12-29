---
source: src/modules/account/session/strategy.ts
generated_at: 2026-12-29T06:26:17.542005+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/strategy.ts

## Purpose
Defines the session "port": a single `SessionStrategy` interface with two adapters, `jwt` (short access token plus rotating refresh token) and `cookie` (one random id, stored hashed, in an HttpOnly cookie or a `ses_…` bearer). Callers such as login, 2FA, OAuth callback and reauth call `activeStrategy()` and never check which mode is on. The mode is chosen once per process from `NODE_SESSION_MODE`. Switching it signs everyone out, because a session row belongs only to the mode that issued it.

## Key elements
- `activeStrategy()`: returns `cookieStrategy` when `getSessionMode() === 'cookie'`, otherwise `jwtStrategy`. It reads the mode on every call and doesn't freeze it at import, so a test or restart that changes the mode is honoured.
- `SessionStrategy`: the port interface.
  - `mode` and `cookieAuthenticates`: the mode (compared against a row's `mode`) and whether the session cookie authenticates ordinary routes or only an SSE stream.
  - `issue`: mints a session at login and puts its credential on the response. It throws `SecondFactorRequiredError` if the account has a second factor that `amr` lacks, and `StaleProofError` if the epoch has moved.
  - `snapshot`: captures the caller's session so a later re-mint can continue it.
  - `reissue`: replaces the caller's session with one claiming a new `amr`, for reauth or a password change. It throws `StaleProofError`.
  - `remint`: re-mints the caller's session after a change that ended every session (a second-factor change). It never fails the response and returns an empty `IssuedSession` on failure.
  - `resolveBearer` and `resolveCookie`: resolve a bearer credential (not an `sk_…` key) or the cookie value into a `Resolution<AuthContext | undefined>`.
  - `watchCookie`: resolves an SSE stream's cookie and keeps its session family, so rechecks survive rotation or re-proof.
  - `credentialOf`: returns the credential that names the caller's own session.
  - `list`: lists the account's live sessions, marking the one that matches `credential`.
- `IssueOptions`: login input.
  - `remember`: the "remember me" tier.
  - `amr`: how `authTime` was proved.
  - `provedAt`: epoch ms when the proof's check began. It becomes `authTime` in seconds, the step-up clock.
  - `epoch`: the account's session epoch.
  - `transport`: defaults to `'cookie'`.
- `ReissueOptions`: `amr`, `epoch` and an optional `snapshot`.
- `SessionSnapshot`: what must survive a replacement: `remember`, `familyId`, `startedAt`, `expiresAt` and `device`.
- `IssuedSession`: the credential fields a login-shaped response carries. `token` is the access JWT (jwt mode only). `sessionToken` is the `ses_…` id (cookie mode with the bearer transport).
- `SESSION_TRANSPORTS` and `SessionTransport`: `'cookie'` or `'bearer'`. Only `cookie` mode has a choice. `jwt` always sets its refresh cookie and returns an access token.
- `SessionRequest`: the `Pick` of `Request` that strategies read (`cookies`, `headers`, `sessionVia`, `credentialKind`).

## Relationships
- `./jwt-strategy.ts` and `./cookie-strategy.ts` are the two implementations. This file imports both and picks between them.
- `./config.ts` supplies `getSessionMode()`, and `src/modules/account/session-mode.ts` supplies the `SessionMode` type.
- `src/kernel/authentication.ts` provides the `Resolution` and `StreamWatch` types used in the resolve and watch signatures.
- The neighbors under `controllers/` (`post-login`, `post-2fa-confirm`, `post-2fa-disable`, `post-2fa-method-remove`, `post-password-change`) are the callers in the graph, through `activeStrategy()`. They cover issue, reissue, remint and snapshot.
- The other neighbors (`services/sessions.ts`, `session/resolver.ts`, `session/session.ts`, `session/account-view.ts`, `session/jwt.ts`) sit in the same session subsystem. Only the types and the strategy files above are visible from this file's own imports.

## Notes
- `epoch` is validated in two places. `issue` and `reissue` throw `StaleProofError` if the account's epoch no longer matches. For a password change, pass the epoch the change's own write stored, never one read after the change.
- Take `snapshot` before any change that deletes the session, so the re-mint can continue its tier and identity.
- `remint` deliberately swallows failure, because the underlying change has already happened.
