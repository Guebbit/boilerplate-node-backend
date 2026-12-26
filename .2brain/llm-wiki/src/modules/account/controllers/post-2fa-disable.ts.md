---
source: src/modules/account/controllers/post-2fa-disable.ts
source_sha256: d02e8385fccc07a84093692bcc983e6ac58c5bfcceb18fe7e97cf5694bb64288
context_sha256: b0b1519e57054fe56d1dad1a707554bbcfa884845ef420f4ed083222cf7b3e4a
generated_at: 2026-12-24T23:52:54.899453+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-disable.ts

## Purpose
Express controller for `POST /account/2fa/disable`. It is a thin HTTP adapter over `twoFactorService.disableTwoFactor`. It disables every armed second factor and the backup codes, then re-issues the caller's session so they stay signed in.

## Key elements
- `post2faDisable(request, response)`: the only export, the route handler. Its flow:
  1. Reads `id` and `amr` from `request.authContext`.
  2. Validates the body with `DisableTwoFactorBody` through `parseBody`. On failure it increments `authTwoFactorDisableTotal` with `method: 'all', status: 'failure'` and returns.
  3. Takes a session snapshot with `sessionSnapshotOf(request, id)`.
  4. Calls `twoFactorService.disableTwoFactor(id, parsed.code, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it records a failure metric and returns.
  6. Otherwise it records a success metric. It then calls `remintSession(...)` with `withProofs(amr, AMR.otp)`, `result.epoch` and the snapshot. Finally it responds `200` with the issued `AuthTokens` through `successResponse`.
  7. Any rejection goes to `catchAs(response, 'post2faDisable')`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `parseBody`, `refused` and `catchAs`, which handle validation, service refusals and error mapping.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `successResponse<AuthTokens>` sends the 200 reply.
- `src/modules/account/services/index.ts`: provides `twoFactorService`, which does the actual disabling.
- `src/modules/account/session/session.ts`: `sessionSnapshotOf` and `remintSession` capture and re-issue the session.
- `src/modules/account/domain/session-proof.ts`: provides `AMR` (the code uses `AMR.otp`) and `withProofs`, which add an OTP proof to the existing authentication methods.
- `src/modules/account/metrics.ts`: `authTwoFactorDisableTotal` counter.
- `src/types/index.ts`: `AuthTokens` and `TwoFactorCodeRequest`.
- `src/modules/account/session/strategy.ts` and `src/modules/account/routes.ts`: neighbors in the graph. This file does not import either. The route guard mentioned in the doc comment is presumably wired in the routes.

## Notes
- The route guard must require fresh critical auth. The body must also carry a valid code or backup code. The doc comment says this prevents a stolen-but-fresh session from disabling 2FA on its own.
- The snapshot is deliberately taken before the service call, because disabling deletes the session the request is signed in on.
- Disabling revokes all sessions, this one included. `remintSession` re-issues one using `result.epoch`, so the caller is not logged out.
- Metrics always use `method: 'all'`. They do not distinguish between TOTP and backup codes.
- Body-parse failures and service refusals both count as `failure`. A thrown error caught by `catchAs` does not increment either counter.
