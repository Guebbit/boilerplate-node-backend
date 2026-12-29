---
source: src/modules/account/services/signup.ts
source_sha256: fd80a6f3779179afcf8e34958807850c1fc234d0abcd99a0e1323d39d5f13980
context_sha256: fc7d35c2be3dadb43cfb2640b3d297c4ec3517b7a0e783560abf5d5d8d4eb824
generated_at: 2026-12-29T06:23:50.054834+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/signup.ts

## Purpose
Implements `POST /account/signup`. It parses the body, runs a series of gates (breached-password check, anti-automation email policy), then creates a self-service account. The account gets no role. Logging in lives in `./login`. The file also writes the audit and analytics records for each attempt.

## Key elements
- **`signupSchema`** (private): extends the contract's `SignupBody` with:
  - `analyticsConsent`, via `optionalBooleanSchema`.
  - `termsAccepted`, which decodes the multipart boolean with `parseFormBoolean` and must be literal `true`.
  - A `superRefine` that checks `passwordConfirm` equals `password`.
- **`SignupInput`**: the type inferred from `signupSchema`. Absent `analyticsConsent` means nobody was asked and nothing is stored. `false` is a stored "no".
- **`guardBreachedPassword`**: calls `assertPasswordNotBreached` and returns a 422 reject if it reports errors. Otherwise it returns `undefined`.
- **`guardEmailPolicy`**: calls `checkEmailPolicy`. On a `'refused'` verdict it returns a decoy success built by `accountUserService.buildSignupDecoy`. That document is never persisted, so a script gets nothing to iterate on. Otherwise it returns `undefined`.
- **`createAccountIfEmailFree`**: calls `accountUserService.emailTaken`.
  - If the email is taken, it returns a 409 `EMAIL_ALREADY_USED`.
  - Otherwise it calls `registerSelfService` with the terms acceptance, the analytics answer, `unverifiedClock(new Date())` and the current locale. It then calls `enqueueIfPending`.
  - A single `.catch` maps database errors through `rejectDatabaseEnvelope('auth', …)`.
- **`signup(body, callerContext)`** (exported): the entry point. It runs `safeParse`, and a parse failure returns a 422 built from `validationErrors`. On success the gates run in order, and the first one to answer decides the result. Afterwards it records the audit entry and the analytics event.

## Relationships
- **Breach check:** `./breached-passwords` supplies `assertPasswordNotBreached`.
- **Anti-automation:** `adapters/antibot` supplies `checkEmailPolicy`.
- **HTTP layer:**
  - `http/response` supplies `generateSuccess`, `generateReject` and `validationErrors`.
  - `http/errors` supplies `rejectDatabaseEnvelope`.
  - `http/request` supplies `parseFormBoolean`.
  - `http/schemas` supplies `optionalBooleanSchema`.
- **i18n:** `i18n/index` supplies `t` and `getCurrentLocale`, used for messages and for the stored locale. `i18n/context` is a neighbor, but this file doesn't import it directly.
- **Observability:** `observability/audit` supplies `recordAudit`. `observability/analytics` supplies `emitAnalyticsEvent` and `buildAnalyticsBase`.
- **Account module:**
  - `../audit` supplies `accountAuditActions.AUTH_SIGNED_UP`.
  - `../analytics` supplies `accountAnalyticsEvents.USER_SIGNED_UP`.
  - `../consent-record` supplies `analyticsAnswer` and `termsAcceptance`.
  - `../config` supplies `unverifiedClock`.
- **Users module:** persistence goes through `accountUserService` from `@modules/users/friends/account`.
- **Not in the neighbor list:** `@api/schemas.zod` supplies `SignupBody`, and `@api/error-codes` supplies `ERROR_CODES`. `adapters/logger` is listed as a neighbor, but nothing in this file uses it.

## Notes
- **Decoy detection:** the decoy path is told apart from a real creation by `result.data.isNew`. Mongoose keeps `isNew` true until `.save()`, so here `true` means no account was created. The audit entry for that case is recorded as an anonymous failure and does not name the decoy user.
- **Audit outcomes:**
  - A failure is recorded with actor `anonymous`.
  - A success is recorded with the new user's id and role `'user'`.
  - Every non-success outcome is audited as a failure: validation errors, breached password, taken email and database errors.
- **Gate order:** breached password, then email policy, then the email-taken lookup and creation. The first gate to answer wins.
- **Analytics consent precedence:** the stored `analyticsConsent` wins over the banner header on `callerContext`. The header applies only if the form carried no answer.
- **Locale:** it is stored on the user so later work with no request, such as queued emails or nightly jobs, can still use it.
- **Unverified accounts:** new accounts get `unverifiedClock`, which `reap:unverified-accounts` follows.
