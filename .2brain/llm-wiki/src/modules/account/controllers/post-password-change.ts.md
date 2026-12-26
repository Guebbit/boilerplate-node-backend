---
source: src/modules/account/controllers/post-password-change.ts
source_sha256: 473c5da60e780e40b3c49331032928d55dd3d81ed42644eaeb1206315b9a6301
context_sha256: b6524bd2b3f50e115264a0ac8ea5222b956f7d3938aafb37ee9bd2c0a875304f
generated_at: 2026-12-24T23:54:08.115861+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-password-change.ts

## Purpose
Express controller for `POST /account/password`. It is a thin HTTP adapter over `accountService.passwordChangeWithCurrent`. It lets an authenticated user change their password by proving the current one, with no email round-trip. The service revokes all other sessions, and this controller re-issues the caller's own session so the active tab stays signed in.

## Key elements
- `postPasswordChange(request, response)` is the only export. Its flow:
  1. Reads the user `id` from `request.authContext!`. The `isAuth` middleware guarantees this is set.
  2. Validates the body with `parseBody(ChangePasswordBody, ...)`. If validation fails, it increments the failure metric and returns, because `parseBody` has already written the response.
  3. Takes a session snapshot with `sessionSnapshotOf(request, id)` before the change. The change purges every session, including the current one, and the re-mint needs the snapshot to continue it.
  4. Calls `accountService.passwordChangeWithCurrent(id, currentPassword, password, passwordConfirm, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it records a failure and returns.
  6. Calls `reissueSession` with `amr: [AMR.password]`, `epoch: epochOf(result.data)` and the snapshot. On success it responds 200 with `successResponse<AuthTokens>`.
  7. Any other error goes to `rejectDatabaseError(response, 'postPasswordChange', error)` and increments the failure metric.

## Relationships
- `../services` (`accountService`) performs the password change and the revocation of other sessions.
- `../session/session` provides `sessionSnapshotOf` and `reissueSession`, which snapshot and re-mint the caller's session.
- `../domain/session-proof` provides the `AMR` constant. This file passes `AMR.password` as the authentication method reference on the re-minted session.
- `../domain/epoch` provides `epochOf`, which reads the epoch stored by the change's own write from the service result.
- `../metrics` provides the `authPasswordChangeTotal` counter, labelled `status: 'success' | 'failure'`.
- `@infrastructure/http/controller` provides `parseBody` and `refused`.
- `@infrastructure/http/request` provides `callerContextOf`.
- `@infrastructure/http/response` provides `successResponse`.
- `@infrastructure/http/errors` provides `rejectDatabaseError`.
- `@infrastructure/adapters/logger` provides `logger`, used to warn when the re-mint fails.
- `@types` provides `ChangePasswordRequest` and `AuthTokens`.

## Notes
- **Re-mint failure still returns 200.** If `reissueSession` fails after the password write and revoke have succeeded, the controller logs a `logger.warn` and responds 200 with an empty `{}` body, meaning no new token. It does not return a 500, because the password did change and all prior sessions are gone either way. The metric is counted as `success`.
- **Validation split.** Body validation covers only what the contract can express, such as missing or out-of-bounds fields, and these count as malformed requests, not wrong passwords. The service handles the rest, such as checking that the repeat password matches.
- **Snapshot ordering matters.** The snapshot has to be taken before the service call, because the service call invalidates the current session.
- The route wiring in `src/modules/account/routes.ts` and the session `strategy` module are listed as graph neighbors, but this file does not import them directly.
