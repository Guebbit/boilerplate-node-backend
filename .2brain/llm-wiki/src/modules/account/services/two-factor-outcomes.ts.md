---
source: src/modules/account/services/two-factor-outcomes.ts
source_sha256: 3ac3ca2c451610620e5e7c164ff4b65e75bc55e3852b6a658ec4349ae61b774f
context_sha256: 4c31f60c6725d1d9ed2e378df5b1ecf4bc0449fd2b69fcc87456130bbb86ad6e
generated_at: 2026-12-29T06:24:14.044038+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-outcomes.ts

## Purpose
Internal module holding what the two-factor flows say back to callers: audited outcomes, standard rejections, fire-and-forget email notices, and a method's public summary. It has no flow of its own. It exists so the challenge, enrollment and lockout flows share one set of responses and cannot drift apart.

## Key elements
- `notifyChange(user, change, method, context)`: queues an email saying the second factors changed. Failures are logged as warnings, not raised.
- `notifyBackupCodeUsed(user, context, use)`: queues a backup-code-used email that includes the remaining code count.
- `notifyLocked(user, context, total)`: queues a lock email with the wait in minutes. It also flags whether `total` has reached `MFA_MAX_TOTAL_FAILURES`, which means the app and emailed codes are now off.
- `ProofNote`: a mutable `{ byBackupCode }` record. The code check fills it in, and `audited` reads it once the outcome settles.
- `audited(outcome, context, action, method, proof?)`: records an audit entry (`success` or `failure`) after the outcome promise resolves, then returns the result unchanged. When a backup code was used, the metadata key is `factor` rather than `backupCode`, because the audit scrubber redacts keys containing "backupcode".
- `saveSpent(user)`: persists the two-factor methods only if the user document is modified. A lost-race error (account gone) is logged and swallowed, and any other error is rethrown.
- `rejectWrongCode(user)`: calls `saveSpent`, then returns a 422 with the wrong-code message.
- `rejectFactorsOff()`: returns a 422 carrying `ERROR_CODES.TWO_FACTOR_FACTORS_OFF`. It is deliberately not a 429, because waiting does not help.
- `rejectLocked(user, now?)`: returns a rate-limited (429) response. The retry-after is the time left on `mfaLockedUntil` (at least 1 second). If no lock is on the loaded document, it falls back to `lockLengthMs(user.mfaTotalFailures) / 1000`.
- `summarize(handler, user)`: builds a `TwoFactorMethodSummary` with method name, `delivers`, optional `target`, and `resendAfter` for delivered methods. It deliberately omits `enrolledAt`.
- `tooSoon(seconds)`: binds the resend-too-soon code and message onto the shared `resendTooSoon` builder.
- `armedEntries(user)`: the user's enrolled entries (those with `enrolledAt`), in registry order.
- `deliverArmedCode(user, method, context, { pending })`: shared send path for an armed, delivered method. Unarmed and unknown methods both get the same 422. The delivery cooldown is checked via `deliveryCooldownRemaining`. With `pending`, a pending enrolment is also served while its code is live. The code continues beyond the visible portion, so the rest of its behavior is not covered here.
- `hasLiveCode` (private): true when `checkDeliveredCode(entry, '')` returns `match` or `miss`.

## Relationships
- **Emails and mail:** builds messages with `../emails` (`twoFactorChangedEmail`, `twoFactorBackupCodeUsedEmail`, `twoFactorLockedEmail`, `recipientLocale`, `greetableName`). It sends them through `./mail` (`sendAccountMail`).
- **Audit:** uses `recordAudit` from `infrastructure/observability/audit` and `BACKUP_CODE_FACTOR` from `../audit`.
- **Responses and i18n:** uses `generateReject`, `generateRateLimited` and the response types from `infrastructure/http/response`. Messages come from `t` in `infrastructure/i18n`.
- **Cooldown:** `../cooldown` supplies `resendTooSoon`.
- **Two-factor registry:** `../two-factor` supplies `orderedEntries`, `checkDeliveredCode`, `deliveryCooldownRemaining`, `lockLengthMs`, `DELIVERED_CODE_RESEND_SECONDS`, `MFA_MAX_TOTAL_FAILURES` and the handler type.
- **Persistence:** `accountUserService.persistTwoFactorMethods` does the write, and `isLostRace` from `infrastructure/persistence/versioning` classifies the failure.
- **Logging and time:** warnings go through `infrastructure/adapters/logger`. `MINUTE_MS` comes from `domain-primitives/time`.
- **Other flow files:** `two-factor-challenge`, `two-factor-enrollment`, `two-factor-lockout` and `reauth` are graph neighbors. These helpers are written for those flows, but this file does not import them.

## Notes
- All notices are fire-and-forget (`void ... .catch(log warn)`), so a queue outage never turns a completed change into an error.
- `rejectLocked` does its work before any code is compared. The lock is a per-account wrong-code budget and reuses the login `RATE_LIMITED` code, so clients already render it.
- `saveSpent` skips the write when nothing changed. This keeps bursts of wrong TOTP attempts from colliding with each other or with the one correct code. The comments say the per-account reservation, not this write, is what bounds guessing.
- `RESEND_TOO_SOON_CODE` is module-private by convention.
