---
source: src/modules/account/services/email-change.ts
source_sha256: d444f08f32711862ef9302974da32ca62cffac1ce82454a8a8f948d0c7372af8
context_sha256: 531fc4b150b2174f067c26dfd4fdaddeb10480071d2f9107f91b4d67eadbcd23
generated_at: 2026-12-29T06:22:05.064905+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/email-change.ts

## Purpose
Implements requesting and cancelling an account email change (`POST` / `DELETE /account/email-change`). A requested address is parked as `pendingEmail` and never replaces `email` until it is confirmed. Confirming lives in `./verification` and undoing in `./email-change-undo`. Which event applies in which state is decided by `../domain/email-change`.

## Key elements
- **`requestEmailChange(userId, requestedEmail, context)`**: the `POST` handler. It runs inside `withOwnAccount` and judges the request in this order:
  - The current address returns 409 `EMAIL_ALREADY_CURRENT`.
  - A frozen account (the last change's undo link is still live) returns 409 `EMAIL_CHANGE_FROZEN`.
  - The same address already pending returns 409 `EMAIL_CHANGE_ALREADY_PENDING`.
  - An address held by another account (`email`, `pendingEmail` or reserved) returns 409 `EMAIL_ALREADY_USED`.
  - Otherwise it calls `saveRequestedEmail`.
  - Database errors go through `rejectDatabaseEnvelope('auth', …)`. Success returns 200 with the user document.
- **`cancelPendingEmailChange(userId, context)`**: the `DELETE` handler. It returns 401 if the user isn't found. It uses `emailChangeNext(state, 'cancel')` to learn whether anything was pending, then calls `accountUserService.cancelPendingEmail`. It is a no-op when nothing is pending.
- **`alreadyHeld(code, messageKey)`** (internal): builds a 409 reject with a translated message.
- **`frozenRefusal(user)`** (internal): returns the 409 `EMAIL_CHANGE_FROZEN` reject, with the undo-until date formatted via `longUtcDateTime`. It returns `undefined` when a request applies.
- **`saveRequestedEmail(user, requestedEmail, context)`** (internal): applies the pacing, then the mailbox budget, then the write and the notifications.
  - If `resendCooldownRemaining` for the email-change token type is above zero, it returns `resendTooSoon` (429 `EMAIL_CHANGE_TOO_SOON`).
  - `mailRecipientRefusal` can refuse the address before anything is saved.
  - Otherwise it calls `storeRequestedEmail`, then `notifyEmailChangeRequested`. A failed write goes through `auditRefusedWrite` with `AUTH_EMAIL_CHANGE_REQUESTED`.
- **`revokeCanceledChange(hadPending, user, context)`** (internal): only when a change was pending, it removes the `email-change` token and records an `AUTH_EMAIL_CHANGE_CANCELED` audit.
- **`RequestedEmail`** (internal interface): `{ saved, undoToken?, confirmToken }`. `undoToken` is absent for an unproved address.
- **`openUndoLink(user, session)`** (internal): for an account with `verifiedAt`, it issues an undo token and assigns `emailUndoUntil` and `emailChangeRequestedAt` on the document. It does not save them. Unproved accounts get no undo link.
- **`storeRequestedEmail(userId, requestedEmail, sessionEpoch)`** (internal): one transaction that does the following:
  - It loads the account under the request's session epoch.
  - It clears `previousEmail`.
  - It opens the undo link.
  - It calls `setPendingEmail`.
  - It calls `postponeUnverified` with now plus one day.
  - The visible code ends partway through this function.

## Relationships
- **`../domain`** (`emailChangeStateOf`, `emailChangeNext`, `undoWindow`): supplies the state table and the undo-window dates.
- **`@infrastructure/http/response`**: `generateSuccess` and `generateReject` build the response envelopes.
- **`@infrastructure/http/errors`**: `rejectDatabaseEnvelope` maps thrown errors to a reject.
- **`@infrastructure/persistence/normalize-email`**: `normalizeEmail` is used to compare addresses.
- **`@infrastructure/runtime/database`**: `withTransaction` wraps the write.
- **`@infrastructure/observability/audit`** and **`../audit`**: `recordAudit` is called with the `accountAuditActions` constants.
- **`@infrastructure/i18n`**: `t`, `getCurrentLocale` and `longUtcDateTime` produce localized refusal messages.
- **`@domain-primitives/time`**: `DAY_MS` sets the one-day postponement of the unverified-account lock.
- **`../cooldown`**: `resendTooSoon` builds the 429 response.
- **Other imports** (outside the neighbor list):
  - `./verification`: `resendCooldownRemaining`, `issueVerificationLink`, `mailVerificationLink`.
  - `./tokens`: `issueToken`, `removeTokens`.
  - `./caller`: `withOwnAccount`, `loadCurrentAccount`, `auditRefusedWrite`.
  - `../mail-budget`: `mailRecipientRefusal`.
  - `../token-types`: the token-type and TTL constants.
  - `@modules/users/friends/account`: `accountUserService`.

## Notes
- The request-time collision check is only half of the collision rule. The unique indexes and `refuseTakenEmail` apply it again at swap time.
- The cooldown is answered before the mailbox budget is touched, so a paced request spends nothing.
- A different address replaces a pending one, and only the newest undo link stays live.
- `openUndoLink` reads the window start before issuing the token and the end date after, so the end date is never earlier than the link's own end.
- The cancel handler loads only `pendingEmail`, which is enough to test whether `cancel` applies.
