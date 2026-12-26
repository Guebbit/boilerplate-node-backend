---
source: src/modules/account/services/two-factor-outcomes.ts
source_sha256: fc4700ae0f37adb3e6825ac08713b3ccfd4eb35ed903beb1f17c15a2e269b2f0
context_sha256: 4c31f60c6725d1d9ed2e378df5b1ecf4bc0449fd2b69fcc87456130bbb86ad6e
generated_at: 2026-12-25T00:02:03.398468+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-outcomes.ts

## Purpose
Holds what the two-factor flows say back to callers: audited outcomes, rejection responses, out-of-band email notices, and the public summary of a method. It is an internal module with no flow of its own. The challenge, enrollment and lockout services share it so their refusals, copy and cooldowns stay consistent.

## Key elements
- `notifyChange(user, change, method, context)`: fire-and-forget email saying the account's second factors changed. A queueing failure is logged as a warning and not raised.
- `notifyBackupCodeUsed(user, context, use)`: fire-and-forget email saying a backup code was used. It reports the remaining backup-code count.
- `notifyLocked(user, context, total)`: fire-and-forget email saying wrong codes locked 2FA checks. It names the lock length and says whether the app and emailed codes are now off (`total >= MFA_MAX_TOTAL_FAILURES`).
- `ProofNote`: a mutable `{ byBackupCode }` note. The code check fills it in and the audit reads it later.
- `audited(outcome, context, action, method, proof?)`: records an audit entry (`success` or `failure`) when the outcome promise resolves, then returns the outcome unchanged. If a backup code proved the caller, the metadata gets `factor: BACKUP_CODE_FACTOR`.
- `saveSpent(user)`: persists the attempt budget a miss used up, but only if the user document is modified. It logs and swallows a lost race (the account is gone) and rethrows other errors.
- `rejectWrongCode(user)`: saves what the miss spent, then returns a 422 "wrong code".
- `rejectFactorsOff()`: a 422 carrying `TWO_FACTOR_FACTORS_OFF`. It is used once the running total has switched off the app and emailed codes, so only a backup code works.
- `rejectLocked(user, now?)`: a 429 rate-limited response. The retry-after is the time left on `mfaLockedUntil`. If no live lock is on the loaded document, it falls back to `lockLengthMs(mfaTotalFailures)`.
- `summarize(handler, user)`: a method's public `TwoFactorMethodSummary` (`method`, `delivers`, optional `target`, and `resendAfter` for delivered methods). It leaves out `enrolledAt`.
- `tooSoon(seconds)`: binds this flow's resend-too-soon error code and message onto the shared `resendTooSoon` builder.
- `armedEntries(user)`: the account's enrolled factors (those with `enrolledAt`), in the registry's order.
- `deliverArmedCode(user, method, context, { pending })`: delivers a code through an armed, delivered method. It returns a 422 for an unarmed, unknown or non-sending method. It returns a 422 "setup expired" for a pending method with no live code, and the cooldown rejection if a code was sent recently. With `pending: true` it also serves a pending enrolment whose code is still live. The rest of the function is not shown here.

## Relationships
- **`../emails`**: supplies the email builders (`twoFactorChangedEmail`, `twoFactorBackupCodeUsedEmail`, `twoFactorLockedEmail`) and the `recipientLocale` and `greetableName` helpers. The builders' types (`TwoFactorChange`, `BackupCodeUse`) come from there too.
- **`./mail`**: `sendAccountMail` queues every notice.
- **`../audit`**: `BACKUP_CODE_FACTOR` is the audit factor label.
- **`@infrastructure/observability/audit`**: `recordAudit` and the `AuditAction` type.
- **`../cooldown`**: `resendTooSoon` is the shared builder behind `tooSoon`.
- **`../two-factor`**: the method registry and policy helpers: `orderedEntries`, `checkDeliveredCode`, `deliveryCooldownRemaining`, `lockLengthMs`, `DELIVERED_CODE_RESEND_SECONDS`, `MFA_MAX_TOTAL_FAILURES` and the `TwoFactorMethodHandler` type.
- **`@infrastructure/http/response`**: `generateReject`, `generateRateLimited`, `generateSuccess` and the response types.
- **`@infrastructure/i18n`**: `t(...)` supplies all user-facing messages.
- **`@infrastructure/adapters/logger`**: warnings for failed notices and lost-race writes.
- **`@infrastructure/persistence/versioning`**: `isLostRace` is used in `saveSpent`.
- **`@domain-primitives/time`**: `MINUTE_MS` converts the lock length to minutes for the lock email.
- **`./two-factor-challenge`, `./two-factor-enrollment`, `./two-factor-lockout`, `./reauth`**: neighbors in the dependency graph. The visible code does not show how they use this file. The module header calls it shared internal outcome code with no flow of its own, so they presumably use its helpers.

## Notes
- All three `notify*` functions swallow queue failures on purpose: the underlying change, spend or lock has already happened.
- The `audited` metadata key is `factor` rather than `backupCode`, because the audit scrubber redacts any key containing "backupcode".
- `summarize` leaves out `enrolledAt` on purpose. Login-step callers have proved only a password, so they must not learn when a factor was armed.
- `rejectFactorsOff` returns 422 rather than 429, because waiting does not help. `rejectLocked` returns 429 with the existing `RATE_LIMITED` code, so clients already render it.
- `saveSpent` skips the write when the document is unmodified. This keeps bursts of wrong TOTP guesses from colliding with each other or with the one right code.
- An unarmed method and an unknown one get the same 422 in `deliverArmedCode`, so a wrong guess reveals nothing. The cooldown response does reveal that a method is armed. The cooldown is enforced inside this function as well as by the route's limiter.
- `RESEND_TOO_SOON_CODE` is deliberately module-private.
