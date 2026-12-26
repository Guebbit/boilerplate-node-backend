---
source: src/modules/account/controllers/post-reauth.ts
source_sha256: a74cb08b0016fb7ba190cf0c1ecddfd03ce6370b705ca9bb860e519cf8ae1492
context_sha256: cfa200365fda171aede957a80885738d6d4d3f9bb7d84d7ded6722ad5cc53982
generated_at: 2026-12-24T23:54:23.050722+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-reauth.ts

## Purpose
HTTP controller for `POST /account/reauth`. It is a thin adapter over the account service's `reauth` method. It answers a `401 REAUTH_REQUIRED` challenge from `requireFreshAuth`. The caller re-proves their identity with a password, or with a mailed code if the account has no password. The controller then re-mints their session with a fresh `auth_time` without ending the session.

## Key elements
- **`postReauth(request, response)`** is the only export. It is an Express handler that does the following:
  1. Reads `id` and `sessionEpoch` from `request.authContext`, which the `isAuth` middleware guarantees.
  2. Validates the body with `parseBody(ReauthBody, ...)`.
  3. Calls `accountService.reauth(id, parsed, callerContextOf(request))`.
  4. Returns early if `refused(response, result)` reports a refusal.
  5. Throws `StaleProofError(id)` if `sessionEpoch` is `undefined`.
  6. Calls `reissueSession(request, response, id, { amr: result.data.amr, epoch: sessionEpoch })`.
  7. Responds `200` with the issued `AuthTokens` via `successResponse`.
- **Metrics:** `authReauthTotal` is incremented with `status: 'failure'` on a body parse failure, a refusal, or any caught error. It is incremented with `status: 'success'` after the session is re-issued.

## Relationships
- **`infrastructure/http/controller`** supplies `parseBody` and `refused`, which handle body validation and refused service results.
- **`infrastructure/http/request`** supplies `callerContextOf`, which builds the caller context passed to the service.
- **`infrastructure/http/response`** supplies `successResponse` for the 200 reply.
- **`infrastructure/http/errors`** supplies `rejectDatabaseError`, which the outer `.catch` uses to produce the error response (labelled `'postReauth'`).
- **`services/index`** supplies `accountService`, whose `reauth` method performs the actual proof check.
- **`session/session`** supplies `reissueSession`, which mints the new session.
- **`session/mint-guard`** supplies `StaleProofError`, thrown when the request has no session epoch.
- **`metrics`** supplies the `authReauthTotal` counter.
- **`types`** supplies the `ReauthRequest` and `AuthTokens` types.
- **`routes.ts`** is the route-registration neighbor. It is not imported here, and the file does not show how it is wired.
- **`adapters/logger`** is a graph neighbor. This file has no direct logger usage.

## Notes
- **Failed re-mint returns 500.** `accountService.reauth` only compares the credential and writes nothing, so a failed re-mint means the challenge was not cleared. The error therefore propagates to the outer `.catch` and returns a 500. It must not return a 200 without a token.
- **The epoch comes from the request.** The re-minted session uses the request's `sessionEpoch`, not the checked account's. A step-up that outlived a "logout everywhere" therefore cannot mint a session on the new epoch. Callers with no session, such as an API key or token, have no epoch and hit `StaleProofError`.
- **`amr` reflects only this call.** The new session's `amr` is whatever this call proved. A code in the body earns `otp`, and nothing is carried over from the login.
- **Related flows.** The doc comment says `postLogin` and `postPasswordChange` end with the same `issueSession` tail. It describes `reissueSession` as reusing that tail.
