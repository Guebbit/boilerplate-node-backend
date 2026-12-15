---
source: src/modules/account/services/signup.ts
source_sha256: 3dad5bffe088b8dbad1e69fcec1fd6ce0630d2ce5a5eba910fc1152a6c79fd7a
context_sha256: 0c5263bb477ca982ff083093ce838e7952789a9a45eff001a458ad43a3dd5875
generated_at: 2026-12-14T11:24:01.170812+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/signup.ts

## Purpose
Implements `POST /account/signup`. It parses and validates the body, runs the gates (breached-password check, then the anti-automation email policy), and then creates the account through the account user service. It also records audit and analytics events for the outcome. Logging in is handled in `./login`.

## Key elements
- `signup(body, callerContext)`: the exported entry point. It returns `Promise<ResponseSuccess<UserDocument> | ResponseReject>`.
  - It parses `body` with `signupSchema`. A parse failure gives a 422 built from `validationErrors`.
  - On success it chains the gates: `guardBreachedPassword`, then `guardEmailPolicy`, then `createAccountIfEmailFree`. The first one to answer decides the result.
  - Afterwards it records the audit entry and, on a real signup, emits the analytics event.
- `signupSchema`: the contract's `SignupBody` (strict, so an unknown key is a 422), extended with these fields:
  - `analyticsConsent` uses `optionalBooleanSchema`.
  - `termsAccepted` is decoded with `parseFormBoolean` and must be literally `true`. Otherwise it fails with `account.signup.terms-not-accepted`.
  - A `superRefine` requires `passwordConfirm` to equal `password`. A mismatch is reported on the `passwordConfirm` path.
- `SignupInput` (exported type): `z.infer` of `signupSchema`. `analyticsConsent` absent means nobody was asked and nothing is stored. `false` is a stored "no".
- `guardBreachedPassword`: calls `assertPasswordNotBreached`. If it returns errors, the result is a 422 reject. Otherwise it returns `undefined` and signup continues.
- `guardEmailPolicy`: calls `checkEmailPolicy`. A `'refused'` verdict returns a decoy success built by `accountUserService.buildSignupDecoy`. The decoy is never persisted. Otherwise it returns `undefined`.
- `createAccountIfEmailFree`:
  - It calls `accountUserService.emailTaken`. A taken email gives a 409 with `ERROR_CODES.EMAIL_ALREADY_USED`.
  - Otherwise it calls `registerSelfService`, passing the current locale from `getCurrentLocale()`, then `enqueueIfPending`, and returns a success.
  - A single `.catch` maps errors through `rejectDatabaseEnvelope('auth', error)`.

## Relationships
- **`@infrastructure/adapters/antibot`**: `checkEmailPolicy` is the rung-2 anti-automation check.
- **`./breached-passwords`**: `assertPasswordNotBreached` supplies the breach errors.
- **`@infrastructure/http/response`**: provides `generateSuccess`, `generateReject`, `validationErrors` and the `ResponseSuccess` and `ResponseReject` types.
- **`@infrastructure/http/errors`**: `rejectDatabaseEnvelope` converts thrown errors into rejects.
- **`@infrastructure/http/request` and `schemas`**: `parseFormBoolean` and `optionalBooleanSchema` decode the boolean form fields.
- **`@infrastructure/i18n`**: `t` supplies the validation and error messages. `getCurrentLocale` supplies the locale that is stored on the new user.
- **`@infrastructure/observability/audit` and `../audit`**: `recordAudit` is called with the `AUTH_SIGNED_UP` action from `accountAuditActions`.
- **`@infrastructure/observability/analytics` and `../analytics`**: `emitAnalyticsEvent` and `buildAnalyticsBase` emit the `USER_SIGNED_UP` event from `accountAnalyticsEvents`.
- **`../consent-record`**: `analyticsAnswer` and `termsAcceptance` build the consent fields that are stored on the user or decoy.

## Notes
- The checks run in a fixed order: schema, breached password, email policy, then the email-taken lookup and creation.
- `Document#isNew` is used to detect a decoy. It stays `true` until `.save()`, and only the antibot refusal returns an unsaved document. So `isNew === true` means no account was created.
  - A failed result or an `isNew` result is audited as a failure, with actor `'anonymous'` for both user id and role. No analytics event is emitted.
  - A real signup is audited as a success with actor role `'user'`, and the new user's id is also the analytics `distinctId`.
- The analytics event's `analyticsConsent` is the consent stored on the new user. If none was stored, it falls back to `callerContext.analyticsConsent` (the banner header).
- A refused email gets the same kind of success response as a genuine signup, so a script has nothing to tell the two apart.
- A taken email returns a distinct 409 (`EMAIL_ALREADY_USED`).
