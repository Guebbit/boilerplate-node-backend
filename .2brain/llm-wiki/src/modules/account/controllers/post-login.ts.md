---
source: src/modules/account/controllers/post-login.ts
source_sha256: b7ea8605d33b8677de8f97a702d11acb48fd2feeda936413903724312740d0c8
context_sha256: 9af33b22c55c3882ed840c01a8508f67e510a1eeea587e8af621b305856b0ada
generated_at: 2026-12-29T06:17:13.727150+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-login.ts

## Purpose
Express controller for `POST /account/login`. It checks credentials through `accountService.login`, then either completes the login by minting a session (refresh token, cookies, short-lived access token) or returns an intermediate step (2FA challenge or deletion-pending claim check). Success and failure metrics, audit and analytics are emitted here rather than in the service.

## Key elements
- `postLogin(request, response)` is the exported handler. `request.body` is typed `LoginRequest | undefined` because Express 5 leaves it undefined when no parser matched.
- `rememberSchema` is a zod schema for the optional `remember` (`RememberTier`) and `transport` (`SESSION_TRANSPORTS`) fields.

Flow:
1. `request.body ?? {}` is passed whole to `accountService.login`. It is not parsed against `LoginBody` here.
2. `remember` and `transport` are parsed first with `parseBody`. An invalid value returns early.
3. `provedAt = Date.now()` is recorded as the step-up clock.
4. If `refused(response, result)` is true, it calls `recordLoginFailure` and returns.
5. If `data.twoFactorEnabledAt` is set, it responds 200 with `buildLoginChallenge(data, [AMR.password])`. No session is created and no login is recorded.
6. If `isRestorable(data)` is true (deletion grace period), it responds 200 with `buildDeletionPending(data, [AMR.password])`. No session is created.
7. Otherwise it calls `issueSession` with `amr`, `provedAt`, `epoch` (from `epochOf(data)`), `remember` and `transport`. Then it calls `recordLoginSuccess`, then `withAccountView`, then `rememberDevice(request, response, data.email)`, then responds 200 with a `LoginOutcome`.
8. The `.catch` calls `rejectDatabaseError(response, 'postLogin', error)`. A `StaleProofError` also triggers `recordLoginFailure`.

## Relationships
- `services/index.ts` provides `accountService.login`, which does the credential check and body validation.
- `services/two-factor-challenge.ts` provides `buildLoginChallenge`. The follow-up step is `postLoginTwoFactor`, which is referenced in a comment and not imported.
- `services/deletion-sign-in.ts` provides `buildDeletionPending`. The client then restores through `POST /account/login/restore`.
- `session/session.ts` provides `issueSession`.
- `session/account-view.ts` provides `withAccountView`.
- `session/device-cookie.ts` provides `rememberDevice`.
- `session/login-observability.ts` provides `recordLoginSuccess` and `recordLoginFailure`.
- `session/mint-guard.ts` provides `StaleProofError`.
- `domain/session-proof.ts` provides `AMR`.
- `domain/epoch.ts` provides `epochOf`.
- `infrastructure/http/controller.ts` provides `parseBody` and `refused`.
- `infrastructure/http/response.ts` provides `successResponse`.
- `infrastructure/http/errors.ts` provides `rejectDatabaseError`.
- `routes.ts` is the neighbor that presumably registers this handler. The file itself doesn't show that.
- `infrastructure/adapters/logger.ts` is a graph neighbor, but this file has no visible import of it.

## Notes
- **Why the body is not parsed here:** the service parses it anyway. A 422 raised in the controller would return before `recordLoginFailure` and drop the attempt from the audit trail. The service's 422 arrives after it and is recorded.
- **Uniform 401s:** an unknown account and a wrong password both answer 401, because the service compares against `DUMMY_PASSWORD_HASH` on a miss. A malformed body is deliberately a 422, in the style of RFC 6749 §5.2 `invalid_request` versus `invalid_grant`.
- **Why `remember` is parsed first:** it is not a secret, so a 422 leaks nothing about the credentials. It also keeps an unknown tier from producing a cookie with no lifetime.
- **Epoch capture:** the epoch is taken from the same document the password was checked on. A password change or logout-everywhere during the hash moves the epoch, and the mint refuses with `StaleProofError`. That error is the only post-credential failure recorded as a login failure.
- **Other errors:** failures during token or cookie steps are not recorded as failed logins, because the password may have been correct.
- **Device cookie:** `rememberDevice` marks the browser familiar after a completed login, so an attacker-caused lockout cannot keep the owner out.
