---
source: src/modules/account/controllers/post-password-change.ts
generated_at: 2026-12-14T11:12:22.872239+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-password-change.ts

## Purpose
Express controller for `POST /account/password`. It is a thin HTTP adapter over `accountService.passwordChangeWithCurrent`. It changes a password by proving the current one, with no email round-trip (unlike the reset flow). The service revokes every other session, and this controller re-mints the caller's own session so the tab they are typing in stays signed in.

## Key elements
- `postPasswordChange(request, response)` is the only export. It does the following:
  1. Reads `id` from `request.authContext!`, which the `isAuth` middleware guarantees.
  2. Validates the body with `parseBody(ChangePasswordBody, ...)`. An invalid body is a malformed request, not a wrong password. It increments the failure metric and returns.
  3. Takes a session snapshot with `sessionSnapshotOf(request, id)` *before* the change, because the change purges the current session too.
  4. Calls `accountService.passwordChangeWithCurrent(id, currentPassword, password, passwordConfirm, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it increments the failure metric and returns.
  6. Otherwise it calls `reissueSession(request, response, id, { amr: [AMR.password], snapshot })` and responds `200` with `successResponse<AuthTokens>`.
  7. Any other rejection goes to `rejectDatabaseError(response, 'postPasswordChange', error)`.

## Relationships
- `../services` (`accountService`): performs the password change and revokes the other sessions.
- `../session/session`: `sessionSnapshotOf` captures the session before the purge. `reissueSession` mints the replacement session and tokens.
- `../domain/session-proof`: supplies `AMR.password`, which is recorded as the authentication method on the re-minted session.
- `../metrics`: `authPasswordChangeTotal` is incremented with `status` set to `success` or `failure`.
- `@infrastructure/http/controller`: `parseBody` validates the body and `refused` detects a service refusal.
- `@infrastructure/http/response`: `successResponse` sends the `200` response.
- `@infrastructure/http/errors`: `rejectDatabaseError` handles unexpected rejections.
- `@infrastructure/http/request`: `callerContextOf` extracts the caller context passed to the service.
- `@infrastructure/adapters/logger`: a failed re-mint is logged as a warning.
- `@types`: provides `ChangePasswordRequest` and `AuthTokens`.
- `../session/strategy` and `../routes`: they are graph neighbors, but this file's code does not import `../session/strategy`. The file itself does not show how it is mounted, so the route wiring is not visible here.

## Notes
- If the session re-mint fails after the password change has succeeded, the controller does not return an error. It logs a warning with `userId` and the error, counts the request as `success`, and responds `200` with an empty body (`{}`, no tokens). The password has already changed and the other sessions are already revoked, so a 500 would misreport what happened.
- The session snapshot must be taken before the service call, because the service call purges the caller's session.
- The function returns a promise chain, but the final `.catch` handles failures, so errors are not propagated to the caller.
- Each outcome increments the metric once: invalid body, refusal and unexpected errors count as `failure`, and the normal path and the re-mint-failure path count as `success`.
