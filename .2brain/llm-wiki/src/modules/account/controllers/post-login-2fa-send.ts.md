---
source: src/modules/account/controllers/post-login-2fa-send.ts
source_sha256: 279de6151e5d155db7e058e4420b9306b483405c50c75f40eb5e5f91e6881c6b
context_sha256: 8f1a9b615c36916a40888289494a5806dd5b8617eca88a9b25b65f70a57b5979
generated_at: 2026-12-14T11:11:58.434558+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-login-2fa-send.ts

## Purpose
Express controller for `POST /account/login/2fa/send`. It is a thin HTTP adapter over `twoFactorService.sendLoginCode`: it sends a fresh two-factor code (mail or text) against a live login challenge. The endpoint is public, and the challenge token acts as the credential.

## Key elements
- `postLoginTwoFactorSend(request, response)` is the only export. It does the following:
  1. Validates the body with `parseBody(SendTwoFactorCodeBody, ...)`. If validation fails, it increments the failure metric with `method: 'unknown'` and returns.
  2. Takes `method` from the parsed body. It takes the challenge from `parsed.challenge`, falling back to `readMfaChallengeCookie(request)`.
  3. If there is no challenge, it responds 401 with the translated message `account.two-factor.challenge-invalid`.
  4. Calls `twoFactorService.sendLoginCode(challenge, method, callerContextOf(request))`.
  5. If the result is refused, it records a failure. Otherwise it records a success and responds 200 with `successResponse<TwoFactorDelivery>(response, result.data, 200)`.
  6. If the promise rejects, it records a failure and calls `rejectDatabaseError(response, 'postLoginTwoFactorSend', error)`.

## Relationships
- `infrastructure/http/controller`: supplies `parseBody` (validation and response on error) and `refused` (checks whether a service result was a refusal and handles the response).
- `infrastructure/http/response`: supplies `successResponse` and `rejectResponse`.
- `infrastructure/http/errors`: supplies `rejectDatabaseError` for unexpected rejections.
- `infrastructure/http/request`: supplies `callerContextOf`, which builds the caller context passed to the service.
- `infrastructure/i18n` (`t`): translates the 401 message.
- `../services`: provides `twoFactorService`.
- `../metrics`: provides the `authTwoFactorCodeSentTotal` counter, labelled by `method` and `status`.
- `../oauth/mfa-redirect`: provides `readMfaChallengeCookie`, the cookie fallback for the challenge.
- `@types`: provides `TwoFactorSendRequest` and `TwoFactorDelivery`.
- Route registration is presumably in `../routes`, which is not shown in this file.

## Notes
- Every exit path increments `authTwoFactorCodeSentTotal`. Body-validation failures use `method: 'unknown'` because `method` has not been parsed yet.
- The cookie fallback for the challenge is the same one `postLoginTwoFactor` uses.
- The handler returns a promise on the service path but returns `undefined` on early exits.
