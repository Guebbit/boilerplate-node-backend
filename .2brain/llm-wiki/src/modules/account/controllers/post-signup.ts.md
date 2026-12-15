---
source: src/modules/account/controllers/post-signup.ts
source_sha256: 901bd91ca06fc0a1c9d398298260f9a6d1c2cf8aa634a0f011b66c857c659440
context_sha256: 7a1c1761d29a7440346a44d69230cf37eb0a7d6100eb8817a55ca6e53b9f5982
generated_at: 2026-12-14T11:12:45.404466+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-signup.ts

## Purpose
Express controller for `POST /account/signup`. It is a thin HTTP adapter over the account service's signup. It takes JSON only, because no image or other write to the store happens before registration. On success it also starts email verification and signs the new user in with session cookies.

## Key elements
- **`postSignup(request, response)`**: the exported controller. It does the following:
  - Passes `request.body ?? {}` to the service unparsed, so validation lives in the service's signup. A missing body gets the same 422 as a body of empty fields.
  - Builds a first-session proof: `{ amr: [AMR.password], provedAt: Date.now() }`.
  - Branches on the service result:
    - **Failure:** counts `failure` and calls `rejectResponse` with the result's status and errors.
    - **`data.isNew` true:** the address was refused by the email policy ("rung 2"). Nothing was created. It logs via `logAntibotRefusal('email-policy', …, 201)`, counts `refused`, and returns a normal-looking 201.
    - **Real signup:** counts `success`, queues the verification email without awaiting it, calls `issueSession`, then returns a 201 with the `Account`.
  - A final `.catch` counts `failure` and calls `rejectDatabaseError(response, 'signup', error)`.
- **`SIGNUP_LOCATION`** (`'/account'`): the location value passed to `createdResponse` for every 201. It is the same for refused and real signups, and it is never an id.

## Relationships
- **`src/modules/account/services/index.ts`**: exports `accountService`. Its signup method does the validation and creation, and its verification-email method queues the verification email.
- **`src/infrastructure/http/response.ts`**: `rejectResponse` and `createdResponse<Account>` build the responses.
- **`src/infrastructure/http/errors.ts`**: `rejectDatabaseError` handles unexpected failures.
- **`src/infrastructure/http/request.ts`**: `callerContextOf(request)` supplies the caller context to both service calls.
- **`src/modules/account/session/session.ts`**: `issueSession` sets the session cookies for the new account.
- **`src/modules/account/domain/session-proof.ts`**: supplies the `AMR` constant used for the password proof.
- **`src/modules/account/metrics.ts`**: `authSignupTotal` is incremented with status `success`, `failure` or `refused`.
- **`src/infrastructure/adapters/logger.ts`**: logs a failure to queue the verification email.
- **`src/infrastructure/http/middlewares/antibot-log.ts`**: `logAntibotRefusal` records the refused-address case.
- **`src/modules/users/friends/account.ts`**: exports `accountUserService`, whose `toAccount(data, null)` maps the document to the `Account` DTO.
- **`src/types/index.ts`**: provides the `Account` and `SignupRequest` types.
- **`src/modules/account/routes.ts`**: presumably wires this handler to the route. The file itself doesn't show that.

## Notes
- **Indistinguishable refusal:** a refused address returns a 201 with the same body and location as a real signup, and no role. The only differences are that no `Set-Cookie` is sent and no verification email is queued.
- **Cookies only:** signup issues session cookies but no access token. The frontend's `POST /account/refresh` bootstrap mints the token, as it does after the OAuth callback.
- **No role lookup:** self-service signup grants no role, so `toAccount` gets `null`.
- **Email failure:** a verification-email failure is logged and does not affect the response. The account works whether or not it is verified.
- **Express 5 body:** `request.body` can be unset when no parser matched the content-type, and multer does not guard against that. This is why the body is typed `| undefined` and defaulted to `{}`.
