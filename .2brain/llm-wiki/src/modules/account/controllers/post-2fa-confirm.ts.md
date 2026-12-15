---
source: src/modules/account/controllers/post-2fa-confirm.ts
generated_at: 2026-12-14T11:11:07.442532+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-confirm.ts

## Purpose
HTTP controller for `POST /account/2fa/methods/{method}/confirm`. It is a thin adapter over `twoFactorService.confirmTwoFactorMethod`. It validates input, confirms a pending two-factor method against a code the caller supplies, then re-issues the caller's session, because arming a factor revokes all sessions. The response includes backup codes if the account had none when the method was armed.

## Key elements
- `post2faConfirm(request, response)`: the only export, an Express handler.
  - Reads `id` and `amr` from `request.authContext`.
  - Validates path params with `ConfirmTwoFactorMethodParams` and the body with `ConfirmTwoFactorMethodBody`, both via `parseBody`.
  - Takes a session snapshot (`sessionSnapshotOf`) before calling the service.
  - Calls `twoFactorService.confirmTwoFactorMethod(id, method, body.code, callerContextOf(request))`.
  - If `refused(response, result)` is true, it increments the failure metric and returns.
  - Otherwise it increments the success metric, calls `remintSession` with `withProofs(amr, AMR.otp)`, and responds 200 with `successResponse<TwoFactorConfirmed>` containing `{ ...result.data, ...issued }`.
  - Wraps the chain in `.catch(catchAs(response, 'post2faConfirm'))`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `parseBody` (validation), `refused` (writes the refusal response for a failed service result) and `catchAs` (error handling).
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `successResponse` writes the 200 response.
- `src/modules/account/services/index.ts`: provides `twoFactorService`, which holds the actual confirmation logic.
- `src/modules/account/session/session.ts`: `sessionSnapshotOf` captures the session state beforehand, and `remintSession` issues a new session afterwards.
- `src/modules/account/domain/session-proof.ts`: `withProofs` and the `AMR` constant (used as `AMR.otp`) add the OTP proof to the caller's existing `amr`.
- `src/modules/account/metrics.ts`: `authTwoFactorEnrollTotal` counter, labelled by `method` and `status`.
- `src/types/index.ts`: `TwoFactorConfirmed` and `TwoFactorConfirmRequest` types.
- `src/modules/account/routes.ts`: the route file is a graph neighbour. This file doesn't import it, and the content doesn't show how it is wired.
- `src/modules/account/session/strategy.ts`: also a graph neighbour, with no direct use visible in this file.

## Notes
- Ordering matters: the session snapshot must be taken before the service call, because confirming deletes the session the request is signed in on.
- The failure metric is incremented on body-validation failure and on service refusal. Path-parameter validation failure returns without incrementing it.
- If body validation fails, `method` comes from the already-validated path params.
- The handler returns early without a value on validation or refusal, and the response has already been written by then.
