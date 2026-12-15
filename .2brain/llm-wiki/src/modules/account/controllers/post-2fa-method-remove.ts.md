---
source: src/modules/account/controllers/post-2fa-method-remove.ts
generated_at: 2026-12-14T11:11:21.026168+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-method-remove.ts

## Purpose
Express controller for `POST /account/2fa/methods/{method}/remove`. It is a thin HTTP adapter that delegates removal to the two-factor service. It drops one two-factor method and leaves the others armed. The caller needs fresh critical auth and a valid code, so a stolen-but-fresh session cannot remove factors one at a time.

## Key elements
- `post2faMethodRemove(request, response)`: the exported handler. Its flow:
  1. Reads `id` and `amr` from `request.authContext`.
  2. Validates `request.params` with `RemoveTwoFactorMethodParams`.
  3. Validates `request.body` with `RemoveTwoFactorMethodBody`. If the body is invalid, it increments `authTwoFactorDisableTotal` with `status: 'failure'` and returns.
  4. Takes a session snapshot via `sessionSnapshotOf`.
  5. Calls `twoFactorService.removeTwoFactorMethod(id, method, body.code, callerContextOf(request))`.
  6. If `refused(response, result)` is true, it records a failure metric and returns.
  7. Otherwise it records a success metric, calls `remintSession` with `withProofs(amr, AMR.otp)` and the snapshot, and responds `200` with `AuthTokens`.
  8. Any rejected promise is handled by `.catch(catchAs(response, 'post2faMethodRemove'))`.

## Relationships
- `infrastructure/http/controller`: supplies `parseBody` (validation), `refused` (writes the refusal response for a service result) and `catchAs` (error handling).
- `infrastructure/http/request`: `callerContextOf` builds the caller context passed to the service.
- `infrastructure/http/response`: `successResponse<AuthTokens>` sends the 200 reply.
- `../services` (`services/index.ts`): exports `twoFactorService`, which this file uses to perform the removal.
- `../session/session`: `sessionSnapshotOf` and `remintSession` preserve and re-issue the caller's session.
- `../domain/session-proof`: `AMR` and `withProofs` add the `otp` proof to the re-minted session.
- `../metrics`: `authTwoFactorDisableTotal` counter.
- `@types` (`types/index.ts`): `AuthTokens` and `TwoFactorCodeRequest` types.
- `routes.ts` is a graph neighbor, presumably where this handler is registered. The file itself does not show that.
- `session/strategy.ts` is a graph neighbor, but this file does not import it directly.

## Notes
- The session snapshot is taken before the service call because removal revokes every session, including the one the request is signed in on. `remintSession` then issues new tokens so the caller stays logged in.
- The metrics reuse `authTwoFactorDisableTotal`, labelled by `method`, rather than a dedicated "remove" counter.
- A params validation failure returns without incrementing the metric. Only body validation failures and service refusals are counted as failures.
- The handler returns a promise on the main path but `undefined` on early validation exits.
