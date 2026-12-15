---
source: src/modules/account/services/two-factor-lockout.ts
source_sha256: cd9a0a3709bbb1587c2a5d9eb74a6a6542c5ec1e4b6adbf00f50caeea5e2e3b1
context_sha256: f5b650baff81175f88beb9b01b9982f4a70c8c4f60c43de93674aa8bf7d4d6b5
generated_at: 2026-12-14T11:24:55.067785+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-lockout.ts

## Purpose
Checks a typed second-factor code against an account's armed factors, behind a per-account wrong-code cap. Every flow that asks for a code goes through this file. It reserves an attempt atomically before comparing, tries the armed factors and then backup codes, and turns the result into an HTTP-style response.

## Key elements
- `FactorVerdict` (type): `'matched' | 'matched-by-backup-code' | 'wrong' | 'locked' | 'off'`.
- `verifyArmedFactor(user, code, context)`:
  - Calls `reserveMfaAttempt` with `MFA_LOCK_POLICY`. If nothing was reserved, it returns `'locked'` and compares nothing.
  - Otherwise it cleans the typed code and walks the factors. A match calls `resetMfaAttempts`. A miss goes to `settleMiss`.
  - It sets `stopped` when `user.mfaTotalFailures >= MFA_MAX_TOTAL_FAILURES`.
- `settleVerdict(verdict, user, onMatch)`:
  - Maps a verdict to a response. A match runs `onMatch(byBackupCode)`.
  - `locked` calls `saveSpent` and then `rejectLocked`. `off` calls `rejectFactorsOff`. `wrong` calls `rejectWrongCode`.
- `proveSecondFactor(user, code, context)`: the `otp` half of `POST /account/reauth`.
  - It returns 422 if `twoFactorEnabledAt` is unset.
  - On a match it persists the spent state with `persistTwoFactorMethods` and returns `{ byBackupCode }`.
  - The doc comment lists 422 for a wrong code, the stop, or no armed factor, and 429 for a locked account.
- `withVerifiedCode(userId, code, context, precondition, onMatch, proof?)`:
  - Shared shape for removing a method, disabling 2FA and regenerating backup codes.
  - It loads the caller via `withOwnAccount` and runs `precondition`. A returned rejection short-circuits before any attempt is spent.
  - It then verifies the code and runs `onMatch`.
  - It records `byBackupCode` on the optional `proof` note and maps database errors through `rejectDatabaseEnvelope('auth', …)`.
- Internal helpers:
  - `consumeBackupCode`: hashes the code with the account's salt and compares it to every stored digest in constant time. It spends a match via `accountUserService.spendBackupCode`.
  - `verifyInOrder`: a sequential, recursive walk of the armed factor handlers.
  - `verifyAnyFactor`: armed factors first, then backup codes.
  - `settleMiss`: counts the miss and decides between `'off'`, `'wrong'` and `'locked'`.

## Relationships
- **`./two-factor-outcomes`**: supplies `armedEntries`, `notifyLocked`, `rejectFactorsOff`, `rejectLocked`, `rejectWrongCode`, `saveSpent` and the `ProofNote` type.
- **`../two-factor`** (`index.ts`, with `backup-codes.ts` and `lockout.ts` behind it): supplies `MFA_LOCK_POLICY`, `MFA_MAX_TOTAL_FAILURES`, `cleanTypedCode`, `hashBackupCode` and the `TwoFactorMethodHandler` type. Each handler's `verify` is invoked per factor.
- **`./caller`**: `withOwnAccount` loads the caller's account.
- **`@modules/users/friends/account`** (`accountUserService`): holds the atomic persistence operations `reserveMfaAttempt`, `resetMfaAttempts`, `countFactorMiss`, `spendBackupCode` and `persistTwoFactorMethods`.
- **`infrastructure/http/response` and `errors`**: `generateSuccess`, `generateReject` and `rejectDatabaseEnvelope` build responses and error envelopes.
- **`infrastructure/i18n`**: `t` supplies the "not enabled" message.
- **`infrastructure/security/constant-time`**: `constantTimeEqual` compares backup-code digests.
- **Callers**: `reauth.ts`, `two-factor-challenge.ts` and `two-factor-enrollment.ts` sit in the same services folder and are the likely consumers. This file doesn't import them. `two-factor.contract.test.ts` covers the module's contract.

## Notes
- **Reserve before compare.** The attempt is reserved with one atomic write before any comparison, so a parallel burst can't all read "under the cap". Enrolment `/confirm` deliberately bypasses this path, because its factor isn't armed yet.
- **Order matters.** Backup codes are tried only after every armed factor has declined. This stops a stolen backup list from shadowing a working authenticator.
- **Timing.** The backup-code loop never exits early, so its running time doesn't reveal which position matched. The spend is a single conditional pull, so two requests with the same code can't both succeed.
- **Sequential walk.** The factor walk is strictly sequential because each handler mutates its own entry (a replay high-water mark or a burned code). An unreadable factor doesn't stop the walk.
- **Two counters.**
  - The per-window reservation produces `locked`.
  - The running total (`mfaTotalFailures`) is incremented only when a readable app or live emailed code was compared. Once it reaches the maximum, only backup codes are tried and a miss answers `'off'`.
- **Lock mail.** The lock notice is sent only when the locking miss involved a real comparison.
- **Saving spent state.** A locked verdict still calls `saveSpent`, so what the miss consumed is persisted before the lock is answered.
