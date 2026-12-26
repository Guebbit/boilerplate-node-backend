---
source: src/modules/account/services/account-deletion.ts
source_sha256: b42663a989f90b23a29f03b1b2a03868994db10cdcacdac8f404c352bb4ac868
context_sha256: 261810b98bbd184b0167d1ba82182d1d36cf3bd117b664fa313d4db094078182
generated_at: 2026-12-24T23:58:29.215280+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/account-deletion.ts

## Purpose
Implements the owner's self-deletion with a grace period. `DELETE /account` locks the account and promises erasure at `purgeAt`. A mailed restore link or a sign-in can cancel the deletion, and `./purge-deletions` performs the erasure. Staff cancel through the `users` module, and the account module learns of it through an event.

## Key elements
- **`AccountDeletionSchedule`**: `{ requestedAt, purgeAt }`, the dates returned to the caller.
- **`RestoreVia`**: `'link' | 'sign-in'`, how the owner canceled.
- **`scheduleAccountDeletion(user, context)`**: the main flow for `DELETE /account`.
  1. Computes `purgeAt` with `deletionPurgeAt`.
  2. Calls `accountUserService.scheduleOwnDeletion` in one transaction. The transaction loads the current account under the request's session epoch via `loadCurrentAccount` and writes the erasure-ledger row with `recordSchedule`.
  3. Revokes sessions with `revokeFor('deletion-scheduled', …)`.
  4. Issues an `ACCOUNT_RESTORE_TOKEN_TYPE` token whose lifetime is `purgeAt - requestedAt`.
  5. Records audit, analytics and metric.
  6. Sends the `deletionScheduledEmail` as an urgent mail, fire-and-forget.
- **`restoreWrites(user, restoredAt)`**: marked `@internal`. It returns a `(session) => Promise<boolean>` write for a spending transaction. It calls `restoreOwnAccount` and, if that restored the account, records the cancellation in the ledger. It resolves `false` if the grace has run out or another restore won. It performs no check of who is asking.
- **`finishRestore(user, via, context)`**: runs after the commit. It removes live restore tokens, then calls `announceRestored`.
- **`announceRestored`** (private): the shared restore trail, made of an audit row (`AUTH_ACCOUNT_DELETE_CANCELED`), an analytics event, a metric and the `accountRestoredEmail`. The link, sign-in and staff paths all use it.
- **`restoreAccountByLink(token, context)`**: `POST /account/restore`. It redeems the token and runs `restoreWrites` in a single transaction. It returns a 200 success on a restore, or refuses via `refuseLink` (the `account.delete.token-not-found` key, documented as a 422) if the link is unknown, expired, spent or past `purgeAt`. It does not sign the user in.
- **`handleRestoredByStaff(userId, canceledAt)`**: the handler for the `user.deletion_canceled` event. It removes restore tokens, records the cancellation in the ledger with the event's timestamp, loads the user and announces the restore with `via: 'staff'`.

## Relationships
- **`@modules/users`** (`accountUserService`, `UserDocument`): owns the lock and unlock writes (`scheduleOwnDeletion`, `restoreOwnAccount`, `getById`).
- **`./erasure-ledger`**: `recordSchedule` and `recordCancellation`.
- **`./caller`**: `loadCurrentAccount` and `auditRefusedWrite`.
- **`./tokens`, `./revocation`, `./mail`**: token issue, redeem and removal, session revocation, and mail sending. The neighbor list includes `./deletion-sign-in` (the sign-in cancellation path) and `./index`. `RestoreVia` and `restoreWrites` appear designed for the sign-in path, but this file does not import either.
- **`../session/mint-guard`**: `StaleProofError`. When it is thrown, the file increments the failure metric before auditing the refusal.
- **`../config`, `../emails`, `../analytics`, `../audit`, `../metrics`, `../token-types`**: the purge date, email builders and locale helpers, event and action names, the `authAccountDeleteTotal` counter, and the restore token type.
- **`@infrastructure/observability/{audit,analytics}`**: `recordAudit`, `emitAnalyticsEvent` and `buildAnalyticsBase`.
- **`@infrastructure/http/response`**: `generateSuccess` and the `ResponseSuccess`/`ResponseReject` types.
- **`@kernel/permissions`**: `systemCallerContext('User')` is used for staff-initiated restores.

## Notes
- **Ordering in `scheduleAccountDeletion`**: the lock and session epoch commit first, then old links are revoked, then the restore link is minted. This stops the purge of old links from taking the new one with it. A failure after the lock leaves a locked account with no mailed link. The owner can still restore it by signing in.
- **Mail is fire-and-forget**: `void sendAccountMail(...)` is used under an eslint-disable, since it never rejects.
- **Locale**: the recipient's own locale is preferred, and the request's locale is only a fallback.
- **Restore does not revive sessions**: the epoch moved at the lock stays.
- **Analytics consent on restore**: it uses the account's own `analyticsConsent`, falling back to the context, because the lock has ended all sessions.
- **Staff restores**: no analytics event is emitted. The staff member appears in `users`' own audit row.
- **Retries**: `handleRestoredByStaff` takes `canceledAt` from the event so that a retried handler does not re-date the cancellation. If the account was already erased, there is nobody left to notify.
