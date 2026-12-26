---
source: src/modules/account/controllers/post-login-restore.ts
source_sha256: c356fcf978ef79b47122c10866e2c98259c34d4efcc04606e80509917a1b0b29
context_sha256: d596f1db429ebcf595792b79bda62e4f258fae22afd599bfa89859d3f9413b49
generated_at: 2026-12-24T23:53:36.091268+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-login-restore.ts

## Purpose
Express controller for `POST /account/login/restore`. It is the last step of a sign-in by an account that is in its deletion grace period. It redeems the claim check (challenge) issued earlier, which cancels the deletion. It then issues a session the same way `postLogin` does.

## Key elements
- **`postLoginRestore(request, response)`** is the only export. It does the following:
  - Validates the body with `LoginRestoreBody` through `parseBody`.
  - Takes the challenge from `parsed.challenge`. If that is omitted (the OAuth case), it reads the challenge from a cookie with `readDeletionChallengeCookie`. If neither exists, it responds 401 with `account.login.restore-challenge-invalid`.
  - Records `provedAt = Date.now()` as the step-up clock.
  - Calls `accountService.restoreAtSignIn(challenge, callerContextOf(request))`. `refused(response, result)` handles a refused result.
  - From `result.data` it takes `user` and `amr`, and computes `epoch` with `epochOf(user)`.
  - Calls `issueSession` with `remember`, `amr`, `provedAt`, `epoch` and `transport`.
  - Calls `recordLoginSuccess`, then builds the body with `withAccountView`.
  - Destroys the deletion challenge cookie, calls `rememberDevice` with the user's email, and responds 200 with `successResponse<AuthTokens>`.
  - Any thrown error goes to `rejectDatabaseError(response, 'postLoginRestore', error)`.

## Relationships
- **`../services/index`**: the controller calls `accountService.restoreAtSignIn` from here to perform the actual restore.
- **`../session/account-view`**: provides `withAccountView`.
- **`../session/device-cookie`**: provides `rememberDevice`.
- **`../session/login-observability`**: provides `recordLoginSuccess`.
- **`../oauth/deletion-redirect`**: reads and destroys the deletion-challenge cookie used in the OAuth flow.
- **`../domain/epoch`**: `epochOf` derives the epoch for the session.
- **`@infrastructure/http/controller`**: provides `parseBody` and `refused`.
- **`@infrastructure/http/request`**: provides `callerContextOf`.
- **`@infrastructure/http/response`**: provides `successResponse` and `rejectResponse`.
- **`@infrastructure/http/errors`**: provides `rejectDatabaseError`.
- **`@infrastructure/i18n`**: `t` supplies the localized 401 message.
- **Callers**: this handler answers the `{ deletionPending: true, challenge }` body from `POST /account/login` or `/login/2fa`. Route wiring is presumably in `../routes`.

## Notes
- The code comments say the claim check is refused unless the account still holds the epoch it was made under. The epoch passed to `issueSession` and `withAccountView` therefore matches that state.
- `provedAt` is captured before the service call, so it marks when the proof's check began.
- The cookie is destroyed and the device remembered only after the session is issued, login success is recorded, and the account view is built.
