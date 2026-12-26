---
source: src/modules/users/services/credentials.ts
source_sha256: e919c8adc5381999351cc3a1be01135ab4b42f10d51061ce61421237cca075a9
context_sha256: 34f8673bab5c8acd840b2e5919e31f92996f505810aa159a5b89e7e64bb352b8
generated_at: 2026-12-25T00:35:24.699590+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/credentials.ts

## Purpose
The write side of the `account` end of the shared kernel for users. It holds narrow, one-operation mutations on a loaded `UserDocument` for credentials, email-change state, inactivity warnings and two-factor state. Each function sets a few fields and persists them through `userRepository`. Callers in `account` (outside this module) do the validation and pacing checks and decide what happens next.

## Key elements
- **`clearDeliveredCode(entry)`**: sets every field in `DELIVERED_CODE_FIELDS` to `undefined` on a loaded entry. It mirrors what a spend did in the database, or resets a method before it is re-armed.
- **`setPassword(user, password, session?)`**: assigns the password and saves. If any modified path falls outside `password`, `mfaFailures` and `mfaLockedUntil`, it uses `userRepository.save`. Otherwise it uses `saveWithoutEdit`, so a plain password change doesn't 412 an open form. A reset also re-stamps `verifiedAt`, so it counts as an edit. It doesn't re-check password strength or breaches.
- **`markEmailVerified(user, session)`**: stamps `verifiedAt` and saves. It does not promote the role.
- **`applyEmailChange(user, newEmail, session)`**:
  - Moves `email` to the new address, keeping the old one in `previousEmail` for the undo link.
  - Clears `pendingEmail` and stamps `verifiedAt`.
  - Calls `bumpSessionEpoch` first, which ends sessions, and throws `DocumentNotFoundError` if the account is gone.
  - Saves through `saveAnnouncingEmail`.
- **`restorePreviousEmail(user, session)`**: puts `previousEmail` back as `email`, clears `previousEmail` and `pendingEmail`, and announces the change. A duplicate-key rejection is possible if another account has taken the old address; the caller answers that as 409.
- **`cancelPendingEmail(user, session?)`**: clears `pendingEmail` and saves.
- **`setPendingEmail(user, email, session?)`**: parks the address in `pendingEmail`, replacing any earlier one, and leaves `email` alone.
- **`markInactivityWarned(user)`**: calls `userRepository.markInactivityWarned` with the current time, so the `reap:inactive-accounts` reaper doesn't warn twice.
- **`planTwoFactorWrite`-based flow**:
  - `writeTwoFactorOutcome(user, options, session?)` plans the write. An empty write returns the outcome from the loaded copy with no database call. Otherwise it calls `userRepository.writeTwoFactor` and throws `DocumentNotFoundError` if the row has vanished.
  - `adoptTwoFactorOutcome(user, outcome, options)` copies the stored outcome back onto the loaded copy and then calls `settleTwoFactorWrite`. It mirrors `twoFactorEnabledAt`, can clear backup codes when the factor is disarmed, and sets minted codes when the stored salt matches the one minted.
  - `persistTwoFactorWrite(user, options)` runs `writeTwoFactorOutcome` and then adopts the outcome.
- **`setPendingAuthenticator(user, pending, startedAt)`**: writes a pending authenticator secret beside the armed one. The loaded copy is left unchanged. It throws `DocumentNotFoundError` if the account is gone.
- The file continues past this point with more two-factor operations that this page does not cover.

## Relationships
- **`src/modules/users/repository.ts`**: every write goes through `userRepository` (`save`, `saveWithoutEdit`, `bumpSessionEpoch`, `markInactivityWarned`, `writeTwoFactor`, `setPendingAuthenticator`). `MfaLockPolicy` is imported from it.
- **`src/modules/users/two-factor-write.ts`**: supplies `planTwoFactorWrite`, `isEmptyWrite`, `markEntryWritten`, `settleTwoFactorWrite`, and the `AuthenticatorSwap`, `TwoFactorWriteOptions` and `TwoFactorWriteOutcome` types.
- **`src/modules/users/model.ts`**: supplies `DELIVERED_CODE_FIELDS` and the `UserDocument`, `DeliveredCodeSlot`, `DeliveredCodeState` and `MfaReservation` types.
- **`src/modules/users/events.ts` and `src/kernel/outbox.ts`**: `saveAnnouncingEmail` uses `announceWithin` to write a `USER_PROFILE_CHANGED` outbox row (`changed: ['email']`) in the caller's transaction.
- **`src/modules/users/friends/account.ts`**: the two-factor writes here assume `account` has already proved the second factor.
- **Callers in `services/`**: `activation.ts`, `own-account.ts` and `remove.ts` are neighbors in the graph. The visible portion of the file doesn't show how they use it.
- **`tests/integration/conditional-writes-core.test.ts`**: a related integration test.

## Notes
- The email operations are document-only. Role promotion from `unverified`, purging links and session rows, and (for `restorePreviousEmail`) ending sessions are left to the caller.
- `applyEmailChange` only sets `previousEmail` when `email` differs from the new address. The driver may re-run the transaction, and by then `email` is already the new one.
- The email-changing operations that announce (`applyEmailChange`, `restorePreviousEmail`) need the caller's open transaction. The caller wakes the relay after commit. Mongoose doesn't nest transactions, which is why `announceWithin` is used.
- `persistTwoFactorWrite` adopts the outcome immediately. `writeTwoFactorOutcome` doesn't, so a retried transaction callback re-plans the same write from the unsettled copy. Call `adoptTwoFactorOutcome` only after commit.
- A missing account is reported as Mongoose's `DocumentNotFoundError`, so `isLostRace` treats it like a failed `save`.
