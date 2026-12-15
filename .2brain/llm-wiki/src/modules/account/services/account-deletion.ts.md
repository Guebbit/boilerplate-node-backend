---
source: src/modules/account/services/account-deletion.ts
source_sha256: 0e5d2b9b8bf34bd5080a0c1db7ed9086c8481742f52b077e19316a43f46e6c70
context_sha256: 05553f1a0dccc61ac4424781637dcb8cd36dec4789af18a3af22b0bd18f6a1d9
generated_at: 2026-12-14T11:18:31.120710+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/account-deletion.ts

## Purpose
Implements the self-deletion grace flow for accounts. The owner's `DELETE /account` locks the account and promises erasure at `purgeAt`. A mailed restore link or a sign-in can cancel it, and `./purge-deletions` erases the account once the grace has run out. Staff cancel through the `users` module, and this file reacts to that as an event.

## Key elements
- `AccountDeletionSchedule` – `{ requestedAt, purgeAt }`, which is what `DELETE /account` answers with.
- `RestoreVia` – `'link' | 'sign-in'`, the owner's way of canceling. Staff are handled separately.
- `scheduleAccountDeletion(user, context)` – computes `purgeAt` with `deletionPurgeAt`, then runs these steps in order:
  1. Locks the account through `accountUserService.scheduleOwnDeletion`. The erasure-ledger row (`recordSchedule`) is written in the same transaction.
  2. Revokes sessions with `revokeFor('deletion-scheduled', …)`.
  3. Issues a restore token whose lifetime is `purgeAt - requestedAt`.
  4. Records an audit entry, emits an analytics event and increments the `scheduled` metric.
  5. Sends an urgent confirmation mail in the recipient's locale (not awaited).
- `restoreWrites(user, restoredAt)` – marked `@internal`. It returns a write for a caller's transaction that clears the lock (`restoreOwnAccount`) and records the cancellation in the ledger. It resolves to `true` only if this call restored the account, and to `false` if the grace has run out or another restore won. It does no authorization check, so the caller must already have verified the link or the sign-in claim.
- `finishRestore(user, via, context)` – runs after a committed restore. It removes live restore tokens, then calls `announceRestored`.
- `restoreAccountByLink(token, context)` – the `POST /account/restore` logic. It spends the token and restores the account in one transaction via `redeemLiveToken`. It returns a 200 success, or a refusal through `refuseLink` (`account.delete.token-not-found`, which the doc comment calls a 422) for an unknown, expired, spent or too-late link. It does not sign the user in.
- `handleRestoredByStaff(userId, canceledAt)` – the handler for the `user.deletion_canceled` event. It removes restore tokens, records the cancellation in the ledger using the event's timestamp, loads the user and announces the restore as `staff`.
- `announceRestored` (private) – a single place that writes the audit row, emits analytics (skipped for staff), increments the `canceled` metric and mails the owner. All restore paths therefore leave the same trail.

## Relationships
- **`@modules/users` (`accountUserService`)** – performs the lock, the restore and the user lookup. It is imported from `@modules/users/friends/account`.
- **`./erasure-ledger`** – `recordSchedule` and `recordCancellation` keep the ledger in step with lock and restore.
- **`./revocation`** – `revokeFor` ends sessions when a deletion is scheduled.
- **`./tokens`** – `issueToken`, `redeemLiveToken`, `removeTokens` and `refuseLink` manage the restore link. The token type is `ACCOUNT_RESTORE_TOKEN_TYPE` from `../token-types`.
- **`./mail` and `../emails`** – `sendAccountMail` sends the mail. `deletionScheduledEmail`, `accountRestoredEmail`, `greetableName` and `recipientLocale` build it.
- **`../config`** – `deletionPurgeAt` computes the erasure date.
- **`../audit`, `../analytics` and `../metrics`** – the audit action names, the analytics event names and the `authAccountDeleteTotal` counter. They are used with `recordAudit` from `@infrastructure/observability/audit` and `emitAnalyticsEvent` and `buildAnalyticsBase` from `@infrastructure/observability/analytics`.
- **`@infrastructure/http/response`** – `generateSuccess`, `ResponseSuccess` and `ResponseReject` shape the restore-by-link result.
- **`@kernel/permissions`** – `systemCallerContext('User')` supplies the caller context for the staff-restore announcement.
- **`./deletion-sign-in`** – I could not confirm how it uses this file, because the content doesn't show it. The `restoreWrites` and `finishRestore` doc comments mention a sign-in claim check, and `RestoreVia` includes `'sign-in'`.
- **`./purge-deletions`** – named in the module doc as the erasure step. It is not imported here.

## Notes
- **Ordering in scheduling:** the lock and its session epoch land in one save. The pending links are then removed, and only after that is the restore link minted, so the purge of old links cannot take the new one. If a failure follows the lock, the account stays locked with no mailed link, and the owner can still restore it by signing in.
- **Restore keeps sessions dead:** a restore does not sign anyone in or revive a session, because the epoch moved at the lock stays.
- **Mail is fire-and-forget:** mails are sent with `void sendAccountMail(...)` and an ESLint floating-promise suppression. The comment says `sendAccountMail` never rejects. Only the scheduling mail is `urgent`.
- **Analytics consent on restore:** the restore event uses `user.analyticsConsent ?? context.analyticsConsent`, because no session exists after the lock.
- **Staff restore:** it emits no analytics event, and `users` holds the staff member's own audit row. `handleRestoredByStaff` takes `canceledAt` from the event so that a retried handler does not re-date the cancellation. If the account was erased before the event is handled, no user is found and no one is mailed.
