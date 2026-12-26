---
source: src/modules/account/controllers/post-verify-request.ts
source_sha256: 684896f513cd827c817cadd9c501af5284e6c03a3c2a749c5d1ade946f745b13
context_sha256: 35382f0d827ad11064190fc5a24ae13555fce8d66f4f999fc65ea0ea25a084aa
generated_at: 2026-12-24T23:54:47.259816+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-verify-request.ts

## Purpose
HTTP controller for `POST /account/email-verification/resend`. It's a thin adapter that re-sends the email verification link for the authenticated caller, which covers mail from signup that never arrived. The decision about which account states can't be verified belongs to the service, so no other caller can bypass it (see `src/modules/account/services/verification.ts`).

## Key elements
- `postVerifyRequest(request, response)` is the only export. It does the following:
  - Reads `id` from `request.authContext!`.
  - Calls `accountService.requestEmailVerificationFor(id, callerContextOf(request))`.
  - Passes the result to `refused(response, result)` and returns early if that handled it.
  - Otherwise sends `successResponse(response, result.data, result.status)`.
  - Routes any rejection through `catchAs(response, 'postVerifyRequest')`.

## Relationships
- `src/modules/account/services/index.ts`: supplies `accountService`. All verification logic lives behind `requestEmailVerificationFor`.
- `src/infrastructure/http/controller.ts`: supplies `refused`, which handles refused service results, and `catchAs`, which handles errors under the label `'postVerifyRequest'`.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which builds the caller context from the request.
- `src/infrastructure/http/response.ts`: supplies `successResponse`, which writes the success response.
- `src/modules/account/routes.ts`: the route layer that wires this handler to the endpoint.

## Notes
- `request.authContext!` is a non-null assertion. It relies on the `isAuthOrOwnerToken` middleware having run first. If this handler is mounted without that middleware, `id` destructuring will throw.
- The controller holds no business rules. It never checks account state itself, and refusals come back as part of the service result.
