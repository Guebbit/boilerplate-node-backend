---
source: src/modules/users/services/credentials.ts
source_sha256: d498829756cf1451a38a0933346308aed9c95821bc8fdbfffce75b636811238d
context_sha256: e66ffdbe63694ba6163325bfc714f2798fc611e99c57840a28468af5a1878619
generated_at: 2026-12-29T06:36:37.549025+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/credentials.ts

## Purpose
This file is the write side of the users module's `account` end of the shared kernel. It offers one narrow mutation per operation on an account's credentials and email state: password, email verification, email change, the unverified-account clock, inactivity warnings, and two-factor writes. Callers pass in an already-loaded and already-validated `UserDocument`, and the file does not re-check what they have already proven.

## Key elements
- `clearDeliveredCode(entry)` clears every field in `DELIVERED_CODE_FIELDS` on a loaded entry.
- `setPassword(user, password, session?)` assigns the password and saves it.
  - It uses `userRepository.save` if any modified path falls outside `password`, `mfaFailures` and `mfaLockedUntil`. A password reset also re-stamps `verifiedAt`, which counts as an edit.
  - Otherwise it uses `saveWithoutEdit`. A plain password change must not 412 an open form.
- `endUnverifiedClock(user, session)` calls `userRepository.endUnverifiedClock` against the database, not the loaded copy.
  - It then clears `unverifiedDueAt` and `unverifiedRemindersDue` on the copy. It also clears `deletedAt` and `deletedBy` if `deletedBy` is `'unverified'`.
  - It unmarks those paths as modified. Locks set by staff, the owner or the quiet-accounts job are left alone.
  - It is marked `@internal`: it opens a locked account, so only a proof of the address may call it.
- `markEmailVerified(user, session)` sets `verifiedAt`, saves, then ends the unverified clock. It moves no roles.
- `applyEmailChange(user, newEmail, session)` swaps a proven `pendingEmail` into `email`.
  - It first calls `refuseTakenEmail`.
  - It keeps `previousEmail` only while an undo window (`emailUndoUntil`) is live.
  - It sets `verifiedAt`, bumps the session epoch (throws `DocumentNotFoundError` if no account matched), saves with an outbox announcement, and ends the unverified clock.
- `restorePreviousEmail(user, session)` puts back `previousEmail`, keeps `verifiedAt`, clears `pendingEmail`, and announces the change. A duplicate-key rejection is left for the caller to answer as 409.
- `cancelPendingEmail(user, session?)` clears `pendingEmail`. It is a no-op when nothing is pending.
- `setPendingEmail(user, email, session?)` parks an address as `pendingEmail` and never touches `email`. It does no collision or pacing check.
- `markInactivityWarned(user)` stamps the warning through the repository so the inactive-accounts reaper does not warn twice.
- `adoptTwoFactorOutcome(user, outcome, options)` copies a two-factor write's result onto the loaded copy and settles it as unmodified. This covers `twoFactorEnabledAt`, discarded backup codes, and minted codes when the stored salt matches.
- `persistTwoFactorWrite(user, options)` runs the two-factor write via `writeTwoFactorOutcome` and then adopts the outcome. An empty write sends nothing and answers from the copy.
- `writeTwoFactorOutcome` begins at the end of the provided source. It is documented as the variant that joins the caller's transaction and does not adopt the outcome. The caller adopts after commit with `adoptTwoFactorOutcome`.

## Relationships
- `../repository` (`userRepository`): all persistence goes through it. It provides `save`, `saveWithoutEdit`, `endUnverifiedClock`, `bumpSessionEpoch` and `markInactivityWarned`. The `MfaLockPolicy` type is also imported from it.
- `@kernel/outbox` (`announceWithin`): enqueues the outbox row inside the caller's transaction (`saveAnnouncingEmail`).
- `../events`: `USER_PROFILE_CHANGED` is the event name for the `user.profile_changed` row, with payload `changed: ['email']`.
- `../model`: supplies `DELIVERED_CODE_FIELDS` and the document and state types.
- `./lookups` (`refuseTakenEmail`): the uniqueness check made inside the transaction in `applyEmailChange`.
- `../two-factor-write`: supplies the planning, settling and outcome helpers and types (`planTwoFactorWrite`, `settleTwoFactorWrite`, `markEntryWritten`, `isEmptyWrite`, `AuthenticatorSwap`, `TwoFactorWriteOptions`, `TwoFactorWriteOutcome`).
- `src/modules/users/friends/account.ts`: the two-factor write docs say `account` has already proved the second factor there.
- The docs name `account/services/password.ts` (`passwordWrite`) as the only caller of `setPassword`.
- `tests/integration/conditional-writes-core.test.ts` is a related integration test.
- `activation`, `own-account`, `remove` and `unverified` are neighbors in `services/`. The visible content does not show how they interact with this file.

## Notes
- Operations are document-only. Ending sessions and purging links and session rows after an email change is the caller's job. The exception is the session-epoch bump inside `applyEmailChange`.
- Email-change saves go through `announceWithin` because Mongoose does not nest transactions. The caller wakes the outbox relay after commit.
- `applyEmailChange` guards the `previousEmail` assignment (`user.email !== newEmail`) because the driver may retry the transaction, and `email` would then already be the new value.
- `persistTwoFactorWrite` throws `DocumentNotFoundError` when the account is gone, which `isLostRace` recognises.
