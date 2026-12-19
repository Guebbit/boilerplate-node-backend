---
source: src/modules/account/controllers/post-password-change.ts
generated_at: 2026-12-19T06:17:26.152310+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-password-change.ts

## Purpose
Express controller for `POST /account/password`. It is a thin HTTP adapter over `accountService.passwordChangeWithCurrent`. The caller proves their current password, with no email round-trip as in the reset flow. The service revokes all other sessions, and this controller re-mints the caller's own session so the active tab stays signed in.

## Key elements
- `postPasswordChange(request, response)` is the only export. It does the following:
  1. Reads the user `id` from `request.authContext`. The `isAuth` middleware guarantees it is set.
  2. Validates the body with `parseBody(ChangePasswordBody, ...)`. An invalid body counts as a malformed request, not a wrong password. It increments the failure metric and returns.
  3. Takes a session snapshot via `sessionSnapshotOf(request, id)` before the change. The change purges every session, including the current one, and the re-mint needs the snapshot to continue it.
  4. Calls `accountService.passwordChangeWithCurrent(id, currentPassword, password, passwordConfirm, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it increments the failure metric and returns.
  6. Calls `reissueSession(request, response, id, { amr: [AMR.password], snapshot })` and responds `200` with `AuthTokens`.
  7. Sends any other rejection to `rejectDatabaseError(response, 'postPasswordChange', error)` and increments the failure metric.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `parseBody` (schema validation) and `refused` (writes the refusal response for a failed service result).
- `src/infrastructure/http/response.ts`: `successResponse<AuthTokens>` writes the 200 response.
- `src/infrastructure/http/errors.ts`: `rejectDatabaseError` handles unexpected failures.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/adapters/logger.ts`: the `logger` records a warning when a re-mint failure is swallowed.
- `src/modules/account/services/index.ts`: exports `accountService`, whose `passwordChangeWithCurrent` performs the password write and the revoke of other sessions.
- `src/modules/account/session/session.ts`: `sessionSnapshotOf` and `reissueSession` capture and re-mint the caller's session.
- `src/modules/account/domain/session-proof.ts`: exports `AMR`. `AMR.password` is the authentication-method reference recorded on the re-minted session.
- `src/modules/account/metrics.ts`: the `authPasswordChangeTotal` counter is labelled `status: 'success' | 'failure'`.
- `src/types/index.ts`: provides the `ChangePasswordRequest` and `AuthTokens` types.

## Notes
- If the re-mint fails after the password change and revoke succeed, the controller still returns `200` with an empty body (`{}`, no tokens). It logs a warning with `userId` and `error`, and counts the attempt as `success`. A 500 here would wrongly tell the caller that the change failed.
- The session snapshot must be taken before the service call, because the call invalidates the current session.
- The service handles the check that the repeated password matches. The schema covers only the contract-level field bounds and presence.
