---
source: src/modules/users/services/credentials.ts
source_sha256: 8342e800f71b4166fab3a41a2171c5d725757ccf8f58dc3068bb1b0b1a3e7075
context_sha256: 8d8b860e700a6501456bc8308850205578b65e06ff95ae2f1d98781e0243decb
generated_at: 2026-12-14T12:22:28.171555+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/credentials.ts

## Purpose
The write side of the "account" end of the users shared kernel. It holds narrow, single-purpose mutations on a loaded `UserDocument`: password, email change and verification, inactivity warning, and two-factor persistence. Callers own the surrounding flow, such as role promotion, link purging and session-row cleanup. This file only changes the document.

## Key elements
- `clearDeliveredCode(entry)` resets every field in `DELIVERED_CODE_FIELDS` on a loaded entry.
- `setPassword(user, password, session?)` assigns the password and saves. It uses `userRepository.save` if any modified path falls outside `password`, `mfaFailures` and `mfaLockedUntil`. Otherwise it uses `saveWithoutEdit`, so a plain change doesn't 412 an open form. A reset also re-stamps `verifiedAt`, which counts as an edit.
- `markSessionsEnded(user, at?)` moves `tokensValidAfter` forward on the document, never backwards. The caller's own `save` carries the change.
- `markEmailVerified(user, session)` stamps `verifiedAt` and saves. It doesn't promote `unverified` to `customer`.
- `applyEmailChange(user, newEmail, session)` does the following:
  - keeps the old address in `previousEmail` (guarded against transaction retries);
  - swaps `pendingEmail` into `email`;
  - stamps `verifiedAt`;
  - ends sessions;
  - saves with a `user.profile_changed` outbox event.
- `restorePreviousEmail(user, session)` is the undo action. It restores `previousEmail` and clears both `previousEmail` and `pendingEmail`. `verifiedAt` stays. It rejects with a duplicate-key error if another account has taken the old address.
- `cancelPendingEmail(user, session?)` clears `pendingEmail` and saves. It is safe to call when nothing is pending.
- `setPendingEmail(user, email)` parks a requested address as `pendingEmail` and does not touch `email`. It does no collision or pacing check.
- `markInactivityWarned(user)` stamps the warning through `userRepository.markInactivityWarned`, so the reaper doesn't warn twice.
- `writeTwoFactorOutcome(user, options, session?)` plans a write with `planTwoFactorWrite`. An empty write returns an outcome built from the loaded copy. Otherwise it calls `userRepository.writeTwoFactor`. It throws Mongoose's `DocumentNotFoundError` if the row is gone.
- `adoptTwoFactorOutcome(user, outcome, options)` copies the stored result back onto the loaded copy and calls `settleTwoFactorWrite`. It handles `twoFactorEnabledAt`, discarded backup codes, and minted codes (only if the stored salt matches).
- `persistTwoFactorWrite(user, options)` runs `writeTwoFactorOutcome` and then `adoptTwoFactorOutcome`.
- The file continues past the visible portion. One further export begins with `set…` and documents parking a new authenticator secret beside the armed one.

## Relationships
- `src/modules/users/repository.ts`: all persistence goes through `userRepository` (`save`, `saveWithoutEdit`, `markInactivityWarned`, `writeTwoFactor`). The file also imports `ACTIVITY_THROTTLE_MS` and the `MfaLockPolicy` type.
- `src/modules/users/model.ts`: provides `DELIVERED_CODE_FIELDS` and the types `UserDocument`, `DeliveredCodeState`, `DeliveredCodeSlot` and `MfaReservation`.
- `src/modules/users/two-factor-write.ts`: provides the planning and settling helpers (`planTwoFactorWrite`, `isEmptyWrite`, `settleTwoFactorWrite`, `markEntryWritten`) and the option and outcome types.
- `src/kernel/outbox.ts` and `src/modules/users/events.ts`: `saveAnnouncingEmail` uses `announceWithin` to write a `USER_PROFILE_CHANGED` outbox row in the caller's transaction. The caller wakes the relay after commit.
- `src/modules/users/friends/account.ts`: the docs say `account` has already proved the second factor before calling the two-factor writes.
- The remaining neighbors (`src/modules/users/services/activation.ts`, `src/modules/users/services/own-account.ts`, `src/modules/users/services/remove.ts`, `src/modules/users/services/index.ts`) are likely consumers. The visible content doesn't show how they use this file.
- Tests: `src/modules/users/tests/unit/mark-sessions-ended.test.ts` and `tests/integration/conditional-writes-core.test.ts` are related. The visible content doesn't show what they cover.

## Notes
- Email operations that take a `session` rely on the caller's transaction. They use `announceWithin` because Mongoose doesn't nest transactions.
- Most functions are "document-only". Role promotion, link and session-row purging, and ending sessions in the restore case are left to callers.
- `persistTwoFactorWrite` mutates the copy at once. The transactional variant `writeTwoFactorOutcome` leaves it unsettled so a retried transaction callback can plan the same write again. The caller then adopts the outcome after commit.
- The docs refer to `isLostRace`, which treats `DocumentNotFoundError` as a lost race.
