---
source: src/modules/account/controllers/post-login.ts
generated_at: 2026-12-24T23:53:53.964211+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-login.ts

## Purpose
Express controller for `POST /account/login`. It checks credentials through `accountService.login`. It then does one of three things: returns a 2FA challenge, returns a deletion-pending claim check, or mints a full session (refresh token, cookies, short-lived access token). Success and failure metrics, audit and analytics are emitted here rather than in the service.

## Key elements
- `postLogin(request, response)`: the exported handler. `request.body` is typed `LoginRequest | undefined`, because Express 5 leaves it undefined when no parser matched.
- `rememberSchema`: a zod schema for the optional `remember` (`RememberTier`) and `transport` (`SESSION_TRANSPORTS`) fields. These are the only fields the controller parses itself.
- Flow of the handler:
  1. Parse `remember` and `transport` with `parseBody`. A failure returns early with a 422.
  2. Record `provedAt = Date.now()` as the step-up clock.
  3. Call `accountService.login(request.body ?? {})`. The body is passed whole and unparsed, and the service does its own parsing.
  4. If `refused(response, result)` is true, call `recordLoginFailure` and stop.
  5. **2FA branch**: if `data.twoFactorEnabledAt` is set, respond 200 with `buildLoginChallenge(data, [AMR.password])`. No session is created and no login is recorded.
  6. **Deletion-grace branch**: if `isRestorable(data)`, respond 200 with `buildDeletionPending(data, [AMR.password])`. The client then decides whether to call `POST /account/login/restore`.
  7. **Normal branch**: compute `epochOf(data)`, call `issueSession(...)`, then `recordLoginSuccess`, then `withAccountView`. Finally call `rememberDevice` and respond 200 with the body as a `LoginOutcome`.
- The `.catch` handler: calls `recordLoginFailure` only for `StaleProofError`, then calls `rejectDatabaseError(response, 'postLogin', error)`.

## Relationships
- `../services/index.ts` exports `accountService`, whose `login` does the credential check. `../services/two-factor-challenge` (`buildLoginChallenge`) and `../services/deletion-sign-in` (`buildDeletionPending`) build the non-session outcomes.
- `../session/session` (`issueSession`) mints the refresh token, cookies and access token. `../session/account-view` (`withAccountView`) shapes the response body. `../session/device-cookie` (`rememberDevice`) marks the browser familiar. `../session/login-observability` supplies `recordLoginSuccess` and `recordLoginFailure`. `../session/mint-guard` supplies `StaleProofError`.
- `../domain/session-proof` supplies `AMR` (the password method reference). `../domain/epoch` supplies `epochOf`.
- `@infrastructure/http/controller` supplies `parseBody` and `refused`. `@infrastructure/http/response` supplies `successResponse`. `@infrastructure/http/errors` supplies `rejectDatabaseError`.
- `isRestorable` comes from `@modules/users`. `SESSION_TRANSPORTS` comes from `../session/strategy`.
- The handler is presumably wired up in `routes.ts`. That wiring is not visible in this file.

## Notes
- **Uniform failures**: an unknown account and a wrong password both answer 401, because the service compares against `DUMMY_PASSWORD_HASH` on a miss. A malformed body gets a 422 from the service, after `recordLoginFailure` has run. A 422 raised in the controller would skip the audit trail, so the credential body is deliberately not parsed here.
- **`remember` is parsed first** because it is not a secret and an unknown tier must not become a cookie with no lifetime.
- **Absent body**: `request.body ?? {}` stops a `TypeError` on `request.body?.remember` and lets the service return its 422.
- **Race protection**: `epochOf(data)` is taken from the same document the password was checked against. A password change or logout-everywhere during the hash moves the epoch, and the mint then refuses with `StaleProofError`. That error is recorded as a failed login, since the password is no longer the account's.
- **Other errors** after the credential check, such as token or cookie failures, are not recorded as login failures.
- The 2FA branch is completed by `postLoginTwoFactor`, and the deletion-grace branch by the restore endpoint. Both are named in comments and live elsewhere.
