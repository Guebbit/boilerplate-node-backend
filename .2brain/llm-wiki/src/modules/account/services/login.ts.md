---
source: src/modules/account/services/login.ts
source_sha256: 27963a050655af95797416506d3d8c57540611626edc7300e2fd11918c761977
context_sha256: 13b2661cfaa143fd7f5c7cb708bd2223e2e1b023ad9c180433a6a92111e257f5
generated_at: 2026-12-14T11:20:43.774239+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/login.ts

## Purpose
Proves a password. `login` authenticates a stranger by email and password, and `verifyOwnPassword` re-confirms a signed-in caller's own password before a sensitive action. Neither function creates a session. Session creation lives in `../session/session`.

## Key elements
- **`login(body: unknown)`** returns `Promise<ResponseSuccess<UserDocument> | ResponseReject>`.
  - It parses `body` with the strict `LoginBody` schema. A parse failure gives a 422 built from `validationErrors`. An unknown key also gives a 422.
  - It loads the user with `accountUserService.findForLogin(email)`. That lookup needs the `select:false` `password` field.
  - It then verifies the password with `accountUserService.verifyPassword`.
  - It returns a 401 with `t('account.login.wrong-data')` if any of these hold: the user is missing, the password doesn't match, or the user is neither `isAuthenticatable` nor `isRestorable`.
  - Otherwise it returns `generateSuccess(user)`. The returned account may be in its deletion grace period (`isRestorable`). The caller then offers a restore instead of creating a session.
  - Any thrown error goes through `rejectDatabaseEnvelope('auth', error)`.
- **`verifyOwnPassword(userId, password, wrongKey)`** checks the caller's own password through `withOwnAccount`.
  - A wrong password returns 422 with `t(wrongKey)`, and `wrongKey` is the i18n key each caller chooses.
  - An account with no stored password (OAuth-only) gets the same 422.
  - A match returns the user via `generateSuccess`.
- **`DUMMY_PASSWORD_HASH`** is a module-private argon2id hash of random bytes. It is computed once at import time with `hashPasswordSync`.

## Relationships
- `@modules/users/friends/account` provides `accountUserService` (`findForLogin`, `verifyPassword`, `hashPasswordSync`).
- `@modules/users` provides `isAuthenticatable`, `isRestorable` and the `UserDocument` type.
- `./caller` provides `withOwnAccount`, which `verifyOwnPassword` uses to load the caller's user.
- `@infrastructure/http/response` provides `generateSuccess`, `generateReject` and `validationErrors`.
- `@infrastructure/http/errors` provides `rejectDatabaseEnvelope`.
- `@infrastructure/i18n` provides `t` for the error messages.

## Notes
- **Timing-attack mitigation:** when the email is unknown, `login` still verifies the password against `DUMMY_PASSWORD_HASH`. "No such account" then costs the same as "wrong password", so response time can't be used to enumerate registered emails. Don't return early on a missing user.
- **422, not 401, in `verifyOwnPassword`:** a 401 would look like an expired session to a client interceptor and log out a session that is still valid.
- **Deletion grace:** an account whose grace period ran out after the query is refused with the same 401 as a wrong password.
- **Request validation:** the `LoginBody` schema is imported from `@api/schemas.zod`.
