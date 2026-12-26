---
source: src/modules/account/openapi.yaml
generated_at: 2026-12-24T23:57:15.652607+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/openapi.yaml

## Purpose
The OpenAPI 3.1 contract for the `account` module (version `0.1.0`). It declares the module's operations, tags, error codes and personal-data export section. Shared pieces (`AccountView`, `Account`, and the `Unauthorized`, `Forbidden`, `ValidationError` and `TooManyRequests` responses) are referenced from `shared/contracts/openapi.root.yaml`. A bundler appears to merge it into the full API contract.

## Key elements
- **`tags`**: `Auth` (sign up, log in, refresh and end a session, and email-based recovery and verification) and `Account` (the signed-in user's profile, credentials, two-factor, data export and deletion). Both are in `x-family: Core`.
- **`x-error-codes`** (module-level): maps each code to an HTTP status and description. The codes are `EMAIL_ALREADY_CURRENT`, `EMAIL_ALREADY_USED`, `EMAIL_ALREADY_VERIFIED`, `EMAIL_CHANGE_ALREADY_PENDING` (all 409), `EMAIL_CHANGE_TOO_SOON`, `EMAIL_VERIFY_RESEND_TOO_SOON`, `TWO_FACTOR_RESEND_TOO_SOON` (all 429, carrying `details.retryAfter`) and `TWO_FACTOR_FACTORS_OFF` (422).
- **`x-personal-data`**: adds a `sessions` section (array of `ExportSession`) to `AccountExportResponse` for `POST /account/export`. Removing the module removes the section.
- **`/account`**, marked `x-versioned: [get, put, patch]`:
  - `GET` (`getAccount`) returns `AccountView`: the profile plus `abilities` and `activity`. A non-passive GET counts as activity.
  - `PUT` (`replaceAccount`) replaces the profile. It accepts JSON or multipart, and `analyticsConsent` is required.
  - `PATCH` (`updateAccount`) merges fields. It accepts JSON, `application/merge-patch+json` or multipart.
  - `DELETE` (`requestAccountDelete`) locks the account at once and schedules erasure. It answers `202 AccountDeletion` and needs a fresh session. If a second factor is armed, it also needs an `otp` proof, or it returns `401 REAUTH_REQUIRED`.
- **`/account/email-change`**, marked `x-versioned: [post]`: `POST` (`requestEmailChange`) sets `pendingEmail`. It sends a 7-day undo notice to the old address. It lists 401, 409 and 429 error codes. The description also names `confirm`, `undo`, `resend` and `DELETE` sub-operations.
- **Local schemas** referenced by these operations: `ReplaceAccountRequest`, `UpdateAccountRequest` and their `...Multipart` variants, `AccountDeletion`, `RequestEmailChangeRequest` and `ExportSession`.

## Relationships
- `src/modules/api-keys/module.ts` is a neighbor module. This file also uses `personalTokenAuth` alongside `bearerAuth` in its security schemes, so personal tokens may be involved. The visible content doesn't show a direct link to the api-keys module.
- `docs/understand/defences/authentication.md` is the related documentation. The file's session, fresh-session and `REAUTH_REQUIRED` behavior relates to authentication.

## Notes
- Operations use a per-operation `x-error-codes` map, keyed by status code, to list which module error codes they can return.
- `x-versioned` is a bundler directive. It adds an `If-Match` parameter and a 412 response to the listed writes, and `ETag` to the 200s. On `/account/email-change` it adds `ETag` and `Content-Location` to the 2xx answers instead.
- The `ETag` on `GET /account` has two parts. The edit part is the account revision, which a role change moves. The body part changes on every read because of `lastActiveAt`. An `If-Match` taken before a role change therefore gets `412`.
- The client's `abilities` copy is for rendering only. The server re-evaluates every request.
- Profile writes refuse `email`, role, account state and password with 422. Email goes through `/account/email-change`, and the password through `POST /account/password`.
- The `PUT` and `PATCH` profile routes sit behind `uploadLimiter` (see `routes.ts`), which is why they list `429`.
- Erasure happens `NODE_ACCOUNT_DELETION_GRACE_DAYS` days after the delete call. The default is 30, and the description says it is never more than one calendar month.
