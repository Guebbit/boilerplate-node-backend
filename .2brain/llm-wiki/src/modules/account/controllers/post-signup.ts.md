---
source: src/modules/account/controllers/post-signup.ts
source_sha256: da4e88cc133712acaddd7daed32a22b99b5276570fd8812d2d1632c748ddd735
context_sha256: c1da9dbb831553e33c786de9c039dfe7b45fb9854416af7f4ecbc8cabd6b7d96
generated_at: 2026-12-24T23:54:38.644439+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-signup.ts

## Purpose
Express controller for `POST /account/signup`. It is a thin HTTP adapter over `accountService.signup`. It accepts JSON only, since no image is handled before registration. It maps the service result to a 201 response, a rejection response, or a database-error response. On a real signup it also starts email verification and signs the user in.

## Key elements
- `postSignup(request, response)` is the exported handler.
  - It passes `request.body ?? {}` to the service unparsed. The service does the validation, so every caller gets the same 422. A missing body (express 5 leaves it unset when no parser matched) gives the same 422 as empty fields.
  - It builds a session proof of `{ amr: [AMR.password], provedAt: Date.now() }`.
  - **Failure result:** it increments `authSignupTotal{status:'failure'}` and calls `rejectResponse` with the service's status and errors.
  - **Refused address (`data.isNew` is true):** the email policy ("rung 2") refused the address and nothing was saved. The handler calls `logAntibotRefusal('email-policy', ...)`, increments `status:'refused'`, and returns the same 201 as a real signup. It sends no verification email and sets no cookies.
  - **Success:** it increments `status:'success'` and sends the verification email without waiting for it. A queueing failure is only logged with `logger.error`. It then calls `issueSession` with the proof plus `epochOf(data)`, and responds `createdResponse<Account>` with `accountUserService.toAccount(data, null)`.
  - **Thrown errors:** it increments `failure` and calls `rejectDatabaseError(response, 'signup', error)`.
- `SIGNUP_LOCATION` is `'/account'`. It is the Location value on every 201, the same for refused and real signups and for all callers.

## Relationships
- `accountService` (`../services`) supplies `signup` and `sendVerificationEmail`.
- `callerContextOf` (`http/request`) builds the caller context passed to both service calls.
- `response.ts` supplies `rejectResponse` and `createdResponse`. `errors.ts` supplies `rejectDatabaseError`.
- `../metrics` supplies the `authSignupTotal` counter.
- `antibot-log` supplies `logAntibotRefusal`. `logger` supplies `logger`.
- `session/session` supplies `issueSession`. `domain/session-proof` supplies `AMR`. `domain/epoch` supplies `epochOf`.
- `users/friends/account` supplies `accountUserService`, which is used to turn the document into the `Account` DTO. The role is passed as `null`.
- `@types` supplies `Account` and `SignupRequest`.
- `routes.ts` is the neighbor that wires this handler to the route.

## Notes
- The refused-address 201 is meant to be indistinguishable from a real one. The only visible difference is that the refused response has no `Set-Cookie`. The file says this is acceptable because the 409 for an address already in use already reveals that an address exists, and rung 2 is off by default.
- `Document#isNew` being true is how the controller detects a refusal. `signup` returns an unsaved document in that case.
- The session is cookie-only. The body stays `Account`, and the frontend's `POST /account/refresh` bootstrap mints the access token, as it does after the OAuth callback.
- The new user is signed in while still `unverified`. Verification is informational, so the account works without it.
- Self-service signup grants no role, so the role passed to the account conversion is always `null`.
