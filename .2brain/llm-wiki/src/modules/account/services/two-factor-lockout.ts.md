---
source: src/modules/account/services/two-factor-lockout.ts
source_sha256: 626d1d4b6ea789546bc10c946f6320253cec5f6baa96d673ea22c847e7a6e776
context_sha256: f5b650baff81175f88beb9b01b9982f4a70c8c4f60c43de93674aa8bf7d4d6b5
generated_at: 2026-12-25T00:01:39.626366+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-lockout.ts

## Purpose
Checks a typed code against an account's armed second factors, behind a per-account wrong-code cap. Every flow that asks for a code goes through here. It reserves an attempt atomically, walks the factors, falls back to backup codes, and turns the outcome into a response.

## Key elements
- **`verifyArmedFactor(user, code, context)`**: Core check. It reserves an attempt first (`reserveMfaAttempt` with `MFA_LOCK_POLICY`), so parallel bursts can't all read "under the cap". If no reservation is granted it returns `'locked'` and compares nothing. On a match it calls `resetMfaAttempts`. On a miss it calls `settleMiss`. It returns a `FactorVerdict`.
- **`FactorVerdict`**: `'matched' | 'matched-by-backup-code' | 'wrong' | 'locked' | 'off'`.
- **`settleVerdict(verdict, user, onMatch)`**: Maps a verdict to a response. A match runs `onMatch(byBackupCode)`. `'locked'` saves spent state, then rejects as locked. `'off'` rejects with factors-off. Anything else rejects as a wrong code.
- **`proveSecondFactor(user, code, context)`**: The `otp` half of `POST /account/reauth`. It returns 422 if `twoFactorEnabledAt` is unset. Otherwise it verifies, then persists the spent backup code or TOTP step with `persistTwoFactorMethods`. Success is `{ byBackupCode }`. Wrong code, stop, or no factor armed gives 422, and lock gives 429.
- **`withVerifiedCode(userId, code, context, precondition, onMatch, proof?)`**: Shared shape for actions gated on the caller's own code (remove a method, disable 2FA, regenerate backup codes). It loads the account via `withOwnAccount` and runs `precondition`, which may reject before any attempt is spent. It then verifies, and on a match optionally sets `proof.byBackupCode` and runs `onMatch`. Errors become `rejectDatabaseEnvelope('auth', …)`.
- **Internal helpers**:
  - `consumeBackupCode` hashes the code with the account's salt and compares it against every stored digest with `constantTimeEqual`, without returning early. On a match it spends it with one conditional `spendBackupCode`.
  - `verifyInOrder` walks the armed factors sequentially and stops at the first match.
  - `verifyAnyFactor` tries the factors, then backup codes.
  - `settleMiss` counts the miss and decides between `'off'`, `'wrong'` and `'locked'`.

## Relationships
- **`./two-factor-outcomes`**: Supplies `armedEntries`, `notifyLocked`, `rejectFactorsOff`, `rejectLocked`, `rejectWrongCode`, `saveSpent` and the `ProofNote` type.
- **`./caller`**: `withOwnAccount` loads the caller for `withVerifiedCode`.
- **`../two-factor`** (`index.ts`): Provides `MFA_LOCK_POLICY`, `MFA_MAX_TOTAL_FAILURES`, `cleanTypedCode`, `hashBackupCode` and `TwoFactorMethodHandler`.
- **`@modules/users/friends/account`**: `accountUserService` does the persistence and counters: `reserveMfaAttempt`, `resetMfaAttempts`, `countFactorMiss`, `spendBackupCode`, `persistTwoFactorMethods`.
- **`@infrastructure/security/constant-time`**: `constantTimeEqual` for digest comparison.
- **`@infrastructure/http/response`** and **`errors`**: `generateSuccess`, `generateReject` and the response types come from `response`. `rejectDatabaseEnvelope` comes from `errors`.
- **`@infrastructure/i18n`**: `t` provides the not-enabled message.
- **`reauth.ts`, `two-factor-challenge.ts` and `two-factor-enrollment.ts`**: These are likely callers, but the file doesn't show it. Its doc comments say every code-asking flow goes through here and that enrolment `/confirm` does not.

## Notes
- Backup codes are always tried after every armed factor, never before. A stolen backup list must not shadow a working authenticator.
- When the running total has reached `MFA_MAX_TOTAL_FAILURES` (the "stopped" state), only backup codes are tried. A miss then yields `'off'`, unless this miss itself locked the account.
- Factors are verified strictly sequentially, because each handler mutates its own entry (replay high-water mark, burned code). A factor that can't be read doesn't stop the walk.
- A miss only counts toward the running total when something readable was actually compared. The lock-notice mail follows the same rule.
- A `'locked'` verdict still calls `saveSpent(user)` before rejecting, so state spent by that last miss is saved.
- Enrolment `/confirm` deliberately bypasses this file, since an unarmed factor guards nothing.
