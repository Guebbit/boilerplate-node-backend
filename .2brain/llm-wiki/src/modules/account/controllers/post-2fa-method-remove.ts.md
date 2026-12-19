---
source: src/modules/account/controllers/post-2fa-method-remove.ts
source_sha256: bcfbc26b449f1f6483b5a9a25ccf7f466c2c5c5b2d28ecf9de4872586824fc6c
context_sha256: b0b1519e57054fe56d1dad1a707554bbcfa884845ef420f4ed083222cf7b3e4a
generated_at: 2026-12-19T06:17:12.029665+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-method-remove.ts

## Purpose
Express controller for `POST /account/2fa/methods/{method}/remove`. It is a thin HTTP adapter over `twoFactorService.removeTwoFactorMethod`. It drops one two-factor method and leaves the others armed. The route requires fresh critical auth and a valid code. This stops a stolen-but-fresh session from removing factors one at a time.

## Key elements
- `post2faMethodRemove(request, response)` is the only export. It does the following:
  - Reads `id` and `amr` from `request.authContext!`.
  - Validates `request.params` with `RemoveTwoFactorMethodParams` and `request.body` with `RemoveTwoFactorMethodBody`, using `parseBody`. It returns early if either fails.
  - Takes a session snapshot with `sessionSnapshotOf(request, id)` before the service call, because the removal deletes the current session.
  - Calls `twoFactorService.removeTwoFactorMethod(id, method, body.code, callerContextOf(request))`.
  - If `refused(response, result)` is true, it records a failure metric and stops.
  - On success, it records a success metric. It then calls `remintSession(...)` with `withProofs(amr, AMR.otp)` and the snapshot, and responds 200 with `successResponse<AuthTokens>(response, issued, 200)`.
  - Errors are routed through `.catch(catchAs(response, 'post2faMethodRemove'))`.

## Relationships
- `infrastructure/http/controller`: supplies `parseBody`, `refused` and `catchAs` for validation, refusal handling and error mapping.
- `infrastructure/http/request`: `callerContextOf` builds the caller context passed to the service.
- `infrastructure/http/response`: `successResponse` sends the 200 token payload.
- `account/services`: provides `twoFactorService`, which holds the removal logic.
- `account/session/session`: provides `sessionSnapshotOf` and `remintSession`, which re-issue tokens after all sessions are revoked.
- `account/domain/session-proof`: `withProofs` (together with the `AMR` constant it is called with) adds an OTP proof to the caller's `amr` for the new session.
- `account/metrics`: `authTwoFactorDisableTotal` counter, labelled by `method` and `status`.
- `src/types`: provides the `AuthTokens` and `TwoFactorCodeRequest` types.
- `account/routes`: wires this handler to the route.
- `account/session/strategy`: no direct use is visible in this file.

## Notes
- The snapshot must be taken before the service call, because removing a factor revokes every session, including the current one. `remintSession` then keeps the caller signed in.
- The metric is `authTwoFactorDisableTotal`, the same counter as the full 2FA disable. Failures are counted for body-validation errors and for refused results, but not for path-parameter validation errors.
- The metric `method` label on a body-validation failure comes from the path parameters.
