---
source: src/modules/account/controllers/post-2fa-method-remove.ts
source_sha256: 1d394319e4dc07b2955521f63cd435f2832fecf34b2b7a3ffa42b3b5bcfdcf8e
context_sha256: b0b1519e57054fe56d1dad1a707554bbcfa884845ef420f4ed083222cf7b3e4a
generated_at: 2026-12-24T23:53:02.747663+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-method-remove.ts

## Purpose
Express controller for `POST /account/2fa/methods/{method}/remove`. It is a thin HTTP adapter over `twoFactorService.removeTwoFactorMethod`. It removes one two-factor method and leaves the others armed. After removal it re-issues a session so the caller stays signed in. The handler's doc comment says this needs fresh critical auth and a valid code, so a stolen but fresh session can't strip factors one at a time.

## Key elements
- `post2faMethodRemove(request, response)` is the only export. Its flow:
  1. Reads `id` and `amr` from `request.authContext!`.
  2. Validates `request.params` with `RemoveTwoFactorMethodParams` and `request.body` with `RemoveTwoFactorMethodBody`, both through `parseBody`. It returns early if either fails.
  3. Takes a session snapshot with `sessionSnapshotOf(request, id)`.
  4. Calls `twoFactorService.removeTwoFactorMethod(id, method, body.code, callerContextOf(request))`.
  5. If `refused(response, result)` is true, it records a failure metric and stops.
  6. Otherwise it records a success metric, calls `remintSession(...)` with `withProofs(amr, AMR.otp)` and `result.epoch`, and responds `200` with `AuthTokens` via `successResponse`.
  7. Any rejection goes to `catchAs(response, 'post2faMethodRemove')`.

## Relationships
- `infrastructure/http/controller` supplies `parseBody` (validation), `refused` (maps a refused service result to a response) and `catchAs` (error handler).
- `infrastructure/http/request` supplies `callerContextOf`, which builds the caller context passed to the service.
- `infrastructure/http/response` supplies `successResponse`.
- `account/services` supplies `twoFactorService`, which does the removal.
- `account/session/session` supplies `sessionSnapshotOf` and `remintSession`. `account/session/strategy` is a neighbor, but this file doesn't use it directly.
- `account/domain/session-proof` supplies `AMR` and `withProofs`. They add the `otp` proof to the existing `amr` on the new session.
- `account/metrics` supplies the `authTwoFactorDisableTotal` counter.
- `account/routes` is a neighbor that presumably wires the handler to the route. This file doesn't show that wiring.
- `@types` supplies `AuthTokens` and `TwoFactorCodeRequest`.

## Notes
- The session snapshot is taken before the service call because removing a factor deletes the session the request is signed in on. The code comment says it revokes every session, this one included.
- The handler re-mints a session on success so the caller isn't logged out.
- Metrics reuse `authTwoFactorDisableTotal`, labelled by `method` and `status`. It is incremented on body-validation failure, service refusal and success. Path-parameter validation failure does not increment it, and neither does an error thrown from the service chain, which goes to `catchAs`.
- On a body-validation failure, the metric uses the raw path `method` from the already-validated params.
