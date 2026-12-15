---
source: src/modules/account/openapi.yaml
source_sha256: a95ea7a0b00a25ad201cfe0efb3b3896c25a3381702b6dc5c0baf896f4e3423a
context_sha256: 0ff9e0ebe0c2fa25d893466c75c5b3fc8fb3c0af58e19fcb524aa6e6d7a18a06
generated_at: 2026-12-14T11:16:44.563651+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `account` module (version `0.1.0`). It declares the module's HTTP operations, error codes and personal-data export section. A bundler merges it into the shared root contract, so removing the module removes its contribution.

## Key elements
- **`tags`**: `Auth` (sign up, log in, refresh, end a session, and email recovery/verification) and `Account` (the signed-in user's own profile, credentials, two-factor, data export and deletion). Both are in `x-family: Core`.
- **`x-error-codes` (top level)**: the module's error catalogue, with status and description for each code:
  - 409: `EMAIL_ALREADY_CURRENT`, `EMAIL_ALREADY_USED`, `EMAIL_ALREADY_VERIFIED`, `EMAIL_CHANGE_ALREADY_PENDING`
  - 429: `EMAIL_CHANGE_TOO_SOON`, `EMAIL_VERIFY_RESEND_TOO_SOON`, `TWO_FACTOR_RESEND_TOO_SOON` (the 429 codes carry `details.retryAfter`)
  - 422: `TWO_FACTOR_FACTORS_OFF`
- **`x-personal-data`**: adds a `sessions` array of `ExportSession` to `AccountExportResponse` for `POST /account/export`.
- **`/account`**, marked `x-versioned: [get, put, patch]`:
  - `GET` (`getAccount`) returns `AccountView`: the profile plus `abilities` and `activity`.
  - `PUT` (`replaceAccount`) replaces the profile. It takes JSON or multipart, and `analyticsConsent` is required.
  - The merge operation (`updateAccount`) merges fields (RFC 7396). It takes JSON, merge-patch+json or multipart.
  - `DELETE` (`requestAccountDelete`) locks the account at once and schedules erasure. It answers 202 with `AccountDeletion`.
- **`/account/email-change`** `POST` (`requestEmailChange`): sets `pendingEmail` and mails both the old and new addresses. The old address gets a 7-day undo link. The path is `x-versioned: [post]`. The related endpoints (`confirm`, `undo`, `resend`, `DELETE`) are mentioned in descriptions.
- **Local schemas** referenced via `#/components/schemas/...`: `ReplaceAccountRequest(+Multipart)`, `UpdateAccountRequest(+Multipart)`, `RequestEmailChangeRequest`, `AccountDeletion`, `ExportSession`.

## Relationships
- Operations use the `bearerAuth` security scheme.
- `src/modules/api-keys/authorization.yaml` and `rules.yaml` are listed as graph neighbors. The visible part of this file shows no direct reference to either. `abilities` is described as the server-enforced rules packed for the client.
- `src/modules/account/module.ts` and `rules.breached-passwords.txt` are listed as neighbors. No direct reference to either appears in the visible content.

## Notes
- The `x-versioned` extension is handled by the bundler. It adds `If-Match` and 412 to the listed writes, and `ETag` to the 200 responses. On `/account/email-change` it adds `ETag` and `Content-Location` to the 2xx responses. Don't hand-write these.
- The `GET /account` `ETag` combines the account revision, which a role change moves, with a body part that changes on every read (`lastActiveAt`). An `If-Match` taken earlier can therefore get 412.
- Profile writes refuse `email`, role, account state and password with 422. Email changes go through `POST /account/email-change`.
- `DELETE /account` and email change need a fresh session. If a second factor is armed, they also need an `otp` proof, and failing that gives `401 REAUTH_REQUIRED` with `details.methods`.
- The erasure grace period is `NODE_ACCOUNT_DELETION_GRACE_DAYS` (default 30, at most one calendar month). Restore is possible through `POST /account/restore`, a login offer, or staff `POST /users/{id}/restore`.
- Operations map their errors with a per-operation `x-error-codes` keyed by status code.
