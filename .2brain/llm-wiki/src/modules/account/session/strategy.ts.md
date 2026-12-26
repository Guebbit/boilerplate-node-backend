---
source: src/modules/account/session/strategy.ts
source_sha256: c7b9f78e3d660fd6015d86a19980de332524f86957732ebbef451afb5a8adf39
context_sha256: d42a92dbc11293b0b5c2b4a67a865e03b9a4ba45806781469c1b665e4090461d
generated_at: 2026-12-25T00:05:13.787354+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/strategy.ts

## Purpose
Defines the session "port": a `SessionStrategy` interface with two adapters, `jwt` (short access token plus rotating refresh token) and `cookie` (one random id, stored hashed, in an HttpOnly cookie or a `ses_…` bearer). Callers such as login, 2FA, the OAuth callback, reauth and the resolver's caller context use `activeStrategy()` and never check which mode is on. The mode is chosen once per process from `NODE_SESSION_MODE`. Switching it signs everyone out, because a session row belongs only to the mode that issued it.

## Key elements
- `activeStrategy()` returns `cookieStrategy` when `getSessionMode()` is `'cookie'`, otherwise `jwtStrategy`. It is evaluated on every call rather than frozen at import, so a test or restart that changes the mode is honoured.
- `SessionStrategy` is the port interface:
  - `mode` and `cookieAuthenticates`. The latter says whether the session cookie authenticates ordinary routes, or only the two SSE streams.
  - `issue()` mints a session at login and puts its credential on the response.
  - `snapshot()` reads what the caller's session carries, so a re-mint can continue it.
  - `reissue()` replaces the caller's session with one claiming a new `amr`, for reauth or a password change.
  - `remint()` re-mints after a change that ended every session, such as a second-factor change. It never fails the response and returns an empty `IssuedSession` if the re-mint fails.
  - `resolveBearer()` and `resolveCookie()` resolve a credential to `Resolution<AuthContext | undefined>`.
  - `watchCookie()` resolves an SSE stream's cookie and keeps its session family, so a recheck survives a rotation or re-proof.
  - `credentialOf()` returns the credential naming the caller's own session on this request, if there is one.
  - `list()` returns the account's live sessions and marks the caller's.
- `SessionRequest` is the slice of a request a strategy reads: `cookies`, `headers`, `sessionVia` and `credentialKind`.
- `SESSION_TRANSPORTS` and `SessionTransport` are `'cookie' | 'bearer'`. They choose how a login hands back its credential, and only `cookie` mode has a choice.
- `IssueOptions` holds the inputs to a login:
  - `remember`
  - `amr`
  - `provedAt` (ms, becomes `authTime` in seconds)
  - `epoch`
  - `transport`, which defaults to `'cookie'`
- `SessionSnapshot` holds what must survive a replacement: `remember`, `familyId`, `startedAt`, `expiresAt` and `device`.
- `ReissueOptions` holds `amr`, `epoch` and an optional `snapshot`.
- `IssuedSession` holds the optional `token` (access JWT, `jwt` mode) and `sessionToken` (`ses_…` id, `cookie` mode with the `bearer` transport).

## Relationships
- `src/modules/account/session/jwt-strategy.ts` and `src/modules/account/session/cookie-strategy.ts` implement `SessionStrategy`. This file imports both and picks between them.
- `src/modules/account/session/config.ts` supplies `getSessionMode()`. `src/modules/account/session-mode.ts` supplies the `SessionMode` type.
- `src/kernel/authentication.ts` supplies the `Resolution` and `StreamWatch` types used in the resolve and watch signatures.
- The neighbors listed below are not imported by this file, which only describes how they consume the port:
  - The `src/modules/account/controllers/post-login.ts`, `post-2fa-confirm.ts`, `post-2fa-disable.ts`, `post-2fa-method-remove.ts` and `post-password-change.ts` controllers.
  - `src/modules/account/services/sessions.ts`
  - `src/modules/account/session/resolver.ts`

## Notes
- `issue()` and `reissue()` can throw `StaleProofError` when the account's epoch differs from `options.epoch`. `issue()` can also throw `SecondFactorRequiredError` for a first session on a 2FA account whose `amr` lacks the second factor.
- `provedAt` should be read before the password hash, the code or the OAuth exchange. It is the time the proof's check began.
- `epoch` must come from the document the proof was checked on. For a step-up it is the request's own epoch. For a password change it is the epoch the change's own write stored, and it must never be one read after the change.
- Call `snapshot()` before any change that deletes the session, so `reissue()` or `remint()` can continue its tier and, in `cookie` mode, the identity shown in the owner's list.
- `jwt` mode always sets its refresh cookie and returns an access token, whatever `transport` says.
- `resolveBearer()` handles `Authorization: Bearer` credentials but not `sk_…` API keys.
- See `docs/understand/sessions.md#which-one-to-pick` for guidance on choosing a mode.
