---
source: src/modules/account/controllers/post-2fa-confirm.ts
source_sha256: bdae05c662ebc4b6d6bbf00396cb2d8643df8715bfc4d3543910d490746de5fd
context_sha256: b0b1519e57054fe56d1dad1a707554bbcfa884845ef420f4ed083222cf7b3e4a
generated_at: 2026-12-19T06:16:59.670118+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-confirm.ts

## Purpose
Express controller for `POST /account/2fa/methods/{method}/confirm`. It is a thin HTTP adapter over `twoFactorService.confirmTwoFactorMethod`. It confirms a pending two-factor method against a code the caller supplies. It then re-issues the caller's session, because arming a factor revokes all existing sessions.

## Key elements
- `post2faConfirm(request, response)`: the only export. Its flow is:
  1. Reads `id` and `amr` from `request.authContext!`.
  2. Validates the path params with `ConfirmTwoFactorMethodParams` and the body with `ConfirmTwoFactorMethodBody`, both through `parseBody`. It returns early if either fails.
  3. Takes a session snapshot with `sessionSnapshotOf(request, id)`.
  4. Calls `twoFactorService.confirmTwoFactorMethod(id, method, body.code, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it increments the `failure` metric and stops.
  6. Otherwise it increments the `success` metric and calls `remintSession(request, response, id, withProofs(amr, AMR.otp), snapshot)`.
  7. Responds `200` with `successResponse<TwoFactorConfirmed>` containing `{ ...result.data, ...issued }`.
  8. Wraps the whole chain with `.catch(catchAs(response, 'post2faConfirm'))`.

## Relationships
- `infrastructure/http/controller`: supplies `parseBody` (schema validation that writes the error response itself), `refused` (detects a refused service result and responds) and `catchAs` (error handler).
- `infrastructure/http/request`: `callerContextOf` builds the caller context passed to the service.
- `infrastructure/http/response`: `successResponse` writes the 200 payload.
- `../services` (`index.ts`): provides `twoFactorService`, which holds the business logic.
- `../session/session`: `sessionSnapshotOf` captures the session state before the change. `remintSession` issues a replacement session afterward.
- `../domain/session-proof`: `withProofs` adds the OTP proof to the caller's existing `amr` for the new session. The `AMR` constant is also imported from this module.
- `../metrics`: `authTwoFactorEnrollTotal` is a counter labeled by `method` and `status`.
- `src/types/index.ts`: provides the `TwoFactorConfirmed` and `TwoFactorConfirmRequest` types.
- `../routes`: presumably registers this handler. The route wiring is not visible in this file.
- `../session/strategy`: not used directly in this file.

## Notes
- The snapshot has to be taken before the service call, because the confirmation deletes the session the request is signed in on.
- The metric is counted differently on the two failure paths. A body validation failure increments `failure`. A path-param validation failure returns without incrementing anything. A service refusal increments `failure`.
- The method label for the body-failure metric comes from the already-validated path params.
- Per the doc comment, backup codes are returned only when the account held none when the method was armed. That logic lives in the service, not here.
- `request.authContext!` is asserted non-null, so the route must sit behind authentication.
