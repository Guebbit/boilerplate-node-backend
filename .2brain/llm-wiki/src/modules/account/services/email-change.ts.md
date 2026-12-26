---
source: src/modules/account/services/email-change.ts
source_sha256: 85daa1ac0f52b6f598dd659af7ce83034cd9e6cf8ba211ce9296a262667d3b72
context_sha256: b828b71e67a04d52af2d004a73bf25d828d05c75fae433b917bfa56010500692
generated_at: 2026-12-24T23:59:05.181559+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/email-change.ts

## Purpose
Implements requesting and cancelling an account email change (`POST` / `DELETE /account/email-change`). A request parks the new address as `pendingEmail` while the account keeps its current, proven `email` until the change is confirmed. Which event applies in which state is defined in `../domain/email-change`. Confirming and undoing live in `./verification`.

## Key elements
- **`requestEmailChange(userId, requestedEmail, context)`**: exported. Runs inside `withOwnAccount` and checks the request in this order:
  1. The address is the current email: 409 `EMAIL_ALREADY_CURRENT`.
  2. The address is already pending: 409 `EMAIL_CHANGE_ALREADY_PENDING`. Nothing is mailed.
  3. Another account holds the address as `email` or `pendingEmail`: 409 `EMAIL_ALREADY_USED`.
  4. Otherwise it calls `saveRequestedEmail`.
  
  Database errors go through `rejectDatabaseEnvelope('auth', …)`. Success returns a 200 with the user document.
- **`alreadyHeld(code, messageKey)`**: builds a 409 reject with a localized message from `t()`.
- **`saveRequestedEmail`**: checks the resend cooldown first and returns 429 `EMAIL_CHANGE_TOO_SOON` if it applies. It then checks the new mailbox's budget with `mailRecipientRefusal`, and a refusal is returned before anything is saved. After that it stores the request and sends the mails. A failed write goes to `auditRefusedWrite`.
- **`cancelPendingEmailChange(userId, context)`**: exported. Loads the user with `pendingEmail` and returns 401 if the user is missing. It works out whether `cancel` applies via `emailChangeNext(emailChangeStateOf(user), 'cancel')`, then calls `accountUserService.cancelPendingEmail`. It is a no-op when nothing is pending.
- **`revokeCanceledChange`**: only when a change was actually pending, removes the `email-change` token and records the `AUTH_EMAIL_CHANGE_CANCELED` audit.
- **`storeRequestedEmail`**: in one transaction (`withTransaction`), it loads the account under the request's `sessionEpoch`, sets `pendingEmail`, and issues two tokens. These are an undo token (`EMAIL_CHANGE_UNDO_TOKEN_TYPE`, TTL `EMAIL_CHANGE_UNDO_TTL_MS`) and a confirm link from `issueVerificationLink`. Returns a `RequestedEmail` of `{ saved, undoToken, confirmToken }`.
- **`notifyEmailChangeRequested`**: sends the notice email with the undo link to the old address. It then mails the verification link to the new address and records the `AUTH_EMAIL_CHANGE_REQUESTED` audit.

## Relationships
- **`../domain` / `../domain/email-change`**: `emailChangeNext` and `emailChangeStateOf` decide whether a cancel applies.
- **`./caller`**: `withOwnAccount`, `loadCurrentAccount` and `auditRefusedWrite` wrap the caller's own-account access, the epoch-checked load and refused-write auditing.
- **`./verification`, `./tokens`, `./mail`**: `issueVerificationLink`, `mailVerificationLink`, `resendCooldownRemaining`, `issueToken`, `removeTokens` and `sendAccountMail`. These files are imported by the code but are not in the neighbor list.
- **`../cooldown`**: `resendTooSoon` builds the 429 response.
- **`../mail-budget`**: `mailRecipientRefusal` enforces the per-mailbox budget.
- **`../emails`**: `emailChangeNoticeEmail`, `greetableName`, `recipientLocale`.
- **`../audit`** and **`@infrastructure/observability/audit`**: `accountAuditActions` and `recordAudit`.
- **`@infrastructure/http/response` / `errors`**: `generateSuccess`, `generateReject` and `rejectDatabaseEnvelope`.
- **`@infrastructure/i18n`**: `t()` for localized messages.
- **`@infrastructure/persistence/normalize-email`**: `normalizeEmail`.
- **`@infrastructure/runtime/database`**: `withTransaction`.
- **`accountUserService`** (`@modules/users/friends/account`): `emailOrPendingEmailTaken`, `setPendingEmail`, `findByIdWithPendingEmail`, `cancelPendingEmail`.

## Notes
- The collision rule is split in two. This file does the request-time check. The unique indexes `users_pending_email` and `users_email` do the swap-time check, since the two moments can be up to 24 hours apart.
- The cooldown check runs before the mailbox budget is touched, so a paced request spends nothing.
- A different address replaces a pending one. Only the newest confirm link and the newest undo link stay live.
- The notice and verification mails are awaited, unlike most account mail, so the response does not race them. They are sent after the commit.
- The audit records that a confirmation is in someone's inbox, not that a field was set.
- A cancel never happens as a side effect of resending the current address.
- The `@infrastructure/adapters/logger`, `@infrastructure/i18n/context` and `./caller`-adjacent neighbors are not used directly in this file's code.
