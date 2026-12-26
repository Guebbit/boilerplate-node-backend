---
source: src/modules/account/controllers/post-2fa-confirm.ts
source_sha256: c4431dfc54107bd6d74b2726d7fec17027c22e685c5a9f412b5d6acea67455fd
context_sha256: b0b1519e57054fe56d1dad1a707554bbcfa884845ef420f4ed083222cf7b3e4a
generated_at: 2026-12-24T23:52:41.669578+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-confirm.ts

## Purpose
Express controller for `POST /account/2fa/methods/{method}/confirm`. It is a thin HTTP adapter over `twoFactorService.confirmTwoFactorMethod`. It arms a pending 2FA method against a code the caller has received. The response includes backup codes when the account had none at the time the method was armed. Because arming a factor revokes every session, the controller also re-issues the caller's session so they stay signed in.

## Key elements
- `post2faConfirm(request, response)`: the exported handler. Its flow:
  1. Reads `id` and `amr` from `request.authContext`.
  2. Validates path params with `ConfirmTwoFactorMethodParams` and the body with `ConfirmTwoFactorMethodBody`, both through `parseBody`. If validation fails it returns early. A body failure also increments the `failure` metric.
  3. Takes a session snapshot with `sessionSnapshotOf` before the service call, because the change deletes the session the request is signed in on.
  4. Calls `twoFactorService.confirmTwoFactorMethod(id, method, body.code, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it records a `failure` metric and stops.
  6. Otherwise it records a `success` metric. It then calls `remintSession` with `withProofs(amr, AMR.otp)`, `result.epoch` and the snapshot.
  7. Sends `successResponse<TwoFactorConfirmed>` with status 200. The body is `{ ...result.data, ...issued }`.
  8. Any rejection is routed to `catchAs(response, 'post2faConfirm')`.

## Relationships
- `infrastructure/http/controller`: supplies `parseBody` (schema validation that writes the error response), `refused` (detects and sends a refused service result) and `catchAs` (error handler).
- `infrastructure/http/request`: `callerContextOf` builds the caller context passed to the service.
- `infrastructure/http/response`: `successResponse` writes the 200 reply.
- `services` (index): provides `twoFactorService`, which holds the business logic.
- `session/session`: `sessionSnapshotOf` and `remintSession` capture and re-issue the session around the revocation.
- `domain/session-proof`: `withProofs` and `AMR` are used to add the OTP proof to the existing `amr` of the re-issued session.
- `metrics`: `authTwoFactorEnrollTotal` counters, labelled by `method` and `status`.
- `types`: `TwoFactorConfirmed` and `TwoFactorConfirmRequest`.
- `routes` is a graph neighbor and presumably mounts this handler. That is not shown in this file.

## Notes
- The session snapshot must be taken before the service call, since the confirmation deletes the current session.
- Metrics are inconsistent on validation failure. A body failure increments the `failure` counter, but a path-parameter failure does not.
- `request.authContext!` is asserted non-null, so the handler relies on auth middleware having run earlier.
- The handler returns `undefined` on early exits and a promise otherwise.
