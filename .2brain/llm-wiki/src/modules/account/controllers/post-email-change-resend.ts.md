---
source: src/modules/account/controllers/post-email-change-resend.ts
source_sha256: 2ac712dcf77e81347ca9515af927d88b6880aa847859beb10a416a216f931a03
context_sha256: 35382f0d827ad11064190fc5a24ae13555fce8d66f4f999fc65ea0ea25a084aa
generated_at: 2026-12-24T23:53:07.601774+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-email-change-resend.ts

## Purpose
HTTP controller for `POST /account/email-change/resend`. It is a thin adapter over `accountService.resendPendingEmailVerificationFor`. It mails the pending new address a fresh verification link and returns the seconds to wait before another resend, the same way `POST /account/email-verification/resend` does. If no email change is pending, it still succeeds and returns `resendAfter` 0.

## Key elements
- `postPendingEmailResend(request, response)`: the only export, an Express handler.
  - It reads `id` from `request.authContext!`.
  - It calls `accountService.resendPendingEmailVerificationFor(id, callerContextOf(request))`.
  - If `refused(response, result)` returns true, it stops and sends nothing more.
  - Otherwise it calls `successResponse(response, result.data, result.status)`.
  - Rejections go to `catchAs(response, 'postPendingEmailResend')`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `refused`, which handles refused service results, and `catchAs`, which handles errors for this handler.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: supplies `successResponse`, which writes the success response.
- `src/modules/account/services/index.ts`: exports `accountService`, which holds the business logic.
- `src/modules/account/routes.ts`: the route layer that wires this handler to the endpoint. The handler's own code does not reference it.

## Notes
- `request.authContext!` is a non-null assertion. The code comment says the `isAuthOrOwnerToken` middleware guarantees it, so the route must be mounted behind that middleware.
- The handler contains no business logic. The service result decides the status and data.
- Having nothing pending is not an error. The response carries `resendAfter` 0.
