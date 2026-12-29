---
source: src/modules/account/openapi.yaml
source_sha256: 7146ef3dc8088031aa4fd3dedd0b57d732f85a957161b6898b6dcb3e95954d04
context_sha256: 051813804d6491f9cd82b70631406b126470c1ab7b8cd9581fb3f4321b85f97c
generated_at: 2026-12-29T06:20:44.005696+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/openapi.yaml

## Purpose
This is the account module's OpenAPI 3.1 contract fragment (version `0.1.0`). It declares the module's tags, error codes, personal-data export section and the `/account` family of paths. It is a per-module piece that a bundler merges into the larger API spec, so removing the module removes its contract.

## Key elements
- **`tags`**:
  - `Auth` (family `Core`) covers sign up, log in, refresh, ending a session, and email-based recovery and verification. It notes that the bearer credential is either an access JWT (`jwt` mode) or an opaque `ses_…` session id (`cookie` mode).
  - `Account` (family `Core`) covers the signed-in user's own profile, credentials, two-factor, data export and deletion. It points to `POST /account/reauth` (`REAUTH_REQUIRED`) and `POST /account/2fa/methods/totp/setup` (`SECOND_FACTOR_ENROLLMENT_REQUIRED`). It also names the `RATE_LIMITED` budgets for wrong 2FA codes and for mails sent on request.
- **`x-error-codes`**: module-specific codes with HTTP status and description.
  - Email: `EMAIL_ALREADY_CURRENT`, `EMAIL_ALREADY_USED`, `EMAIL_ALREADY_VERIFIED`, `EMAIL_CHANGE_ALREADY_PENDING`, `EMAIL_CHANGE_FROZEN` (all 409), plus `EMAIL_CHANGE_TOO_SOON` and `EMAIL_VERIFY_RESEND_TOO_SOON` (429, with `details.retryAfter`).
  - Two-factor: `TWO_FACTOR_FACTORS_OFF` (422) and `TWO_FACTOR_RESEND_TOO_SOON` (429).
- **`x-personal-data`**: adds a `sessions` section (an array of `ExportSession`) to the `POST /account/export` response (`AccountExportResponse`).
- **`/account`** is marked `x-versioned: [get, put, patch]`:
  - `get` (`getAccount`) returns an `AccountView`: the profile plus `abilities`, `activity` and `unverifiedLockAt`.
  - `put` (`replaceAccount`) replaces the profile, as JSON or multipart (`ReplaceAccountRequest` and its Multipart variant).
  - `patch` (`updateAccount`) merges fields (RFC 7396), as JSON, `application/merge-patch+json` or multipart (`UpdateAccountRequest` and its Multipart variant).
  - `delete` (`requestAccountDelete`) locks the account at once and schedules erasure. It returns 202 with `AccountDeletion`.
- **`/account/email-change`** (`x-versioned: [post]`): `post` starts an email change. The new address is held as `pendingEmail` until it is confirmed at `/account/email-change/confirm`. The old address is notified, and an address that was proven gets a 7-day undo link.
- Security schemes used: `bearerAuth` and `personalTokenAuth`, with `read:Account` and `write:Account` scopes. `delete` accepts `bearerAuth` only.

## Relationships
- **`src/modules/account/openapi.root.yaml`**: this file's `#/components/...` refs, such as `ExportSession`, `AccountDeletion` and the `ReplaceAccountRequest` and `UpdateAccountRequest` schemas, point to the module's own components. The `openapi.root.yaml` neighbor is the likely home of those components, but that isn't visible in the shown content.
- **`../../../shared/contracts/openapi.root.yaml`**: supplies the shared `AccountView` and `Account` schemas and the `Unauthorized`, `Forbidden`, `ValidationError` and `TooManyRequests` responses.
- **`src/modules/access/openapi.yaml`**: the graph links it as a neighbor. The visible content shows no direct reference to it.

## Notes
- `x-versioned` is a bundler hint. For the listed methods it adds an `If-Match` parameter and a 412 response, and an `ETag` on the 200s. For `/account/email-change` it adds `ETag` and `Content-Location` to the 2xx answers.
- The `get` ETag moves on every read because the body includes `lastActiveAt`. A role change also moves its edit part, so an earlier `If-Match` can answer 412.
- The client's copy of `abilities` has no authority. The server re-evaluates every request.
- A non-passive `GET /account` counts as session activity.
- `put` and `patch` reject an `email` in the body with 422. Role and state belong to the admin `/users` endpoints, email to `POST /account/email-change`, and password to `POST /account/password`.
- A `put` must always state `analyticsConsent`. The image is set by upload, cleared by an explicit `imageUrl` null, and kept if never mentioned.
- Erasure after `delete` happens after `NODE_ACCOUNT_DELETION_GRACE_DAYS` days (30 by default, never more than a calendar month). It needs a critically fresh session, and `401 REAUTH_REQUIRED` carries `details.methods` when a second factor is armed. Restore is possible via the mailed link (`POST /account/restore`), by signing in, or by staff (`POST /users/{id}/restore`).
- The `put` and `patch` 429 responses come from `uploadLimiter`, which is configured in `routes.ts`.
- Per-operation `x-error-codes` (for example `'401': [REAUTH_REQUIRED]`) tie status codes to the module-level code list.
