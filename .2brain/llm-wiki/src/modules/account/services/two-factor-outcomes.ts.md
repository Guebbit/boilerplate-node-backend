---
source: src/modules/account/services/two-factor-outcomes.ts
source_sha256: aecc18d4a9ddf586858248cc8e54718f214e6b5d26e52d21f9cfa9e3188c8045
context_sha256: 4c31f60c6725d1d9ed2e378df5b1ecf4bc0449fd2b69fcc87456130bbb86ad6e
generated_at: 2026-12-14T11:25:17.392245+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-outcomes.ts

## Purpose
Collects what the two-factor flows say back to the caller or account holder. That covers audited outcomes, standard refusals, out-of-band email notices, and the public summary of a method. It is an internal module with no flow of its own. Challenge, enrollment and lockout services share it so their responses and cooldowns stay consistent.

## Key elements
- `notifyChange(user, change, method, context)`: fire-and-forget email saying the account's second factors changed. A queue failure is logged as a warning, not raised.
- `notifyBackupCodeUsed(user, context, use)`: fire-and-forget email saying a backup code was used. It includes the remaining code count.
- `notifyLocked(user, context, total)`: fire-and-forget email saying wrong codes locked 2FA checks. It names the lock length and whether the app and emailed codes are now off (`total >= MFA_MAX_TOTAL_FAILURES`).
- `ProofNote`: mutable `{ byBackupCode }` object. The code check fills it in, and `audited` reads it later.
- `audited(outcome, context, action, method, proof?)`: records an audit entry (`success` or `failure`) when the outcome promise resolves. It returns the result unchanged.
- `saveSpent(user)`: persists what a wrong code spent, but only if the user document is modified. It logs and swallows a lost race (`isLostRace`) and rethrows other errors.
- `rejectWrongCode(user)`: calls `saveSpent`, then returns a 422 "wrong code" rejection.
- `rejectFactorsOff()`: 422 rejection with the `TWO_FACTOR_FACTORS_OFF` code. It is 422 rather than 429 because waiting does not help.
- `rejectLocked(user, now?)`: 429 rate-limited rejection. Its retry-after comes from `mfaLockedUntil` if still in the future, otherwise from `lockLengthMs(mfaTotalFailures)`.
- `summarize(handler, user)`: public `TwoFactorMethodSummary` with method name, `delivers`, optional `target`, and `resendAfter` for delivered methods.
- `tooSoon(seconds)`: binds the `TWO_FACTOR_RESEND_TOO_SOON` code and its message onto `resendTooSoon`.
- `armedEntries(user)`: the account's enrolled factors (those with `enrolledAt`), in registry order.
- `deliverArmedCode(user, method, context, { pending })`: sends a code through one armed, delivered method. It rejects (422) unarmed, unknown or non-sending methods alike, and answers a cooldown (`tooSoon`) if a code was sent recently. With `pending`, it also serves a not-yet-armed enrolment while its code is still live. A pending code that is gone, expired or burned gets a "setup expired" rejection. The file content shown ends partway through the sending call, so what happens after `handler.send` is not covered here.

## Relationships
- Mail: `../emails` builds the message bodies and locale and name helpers. `./mail` (`sendAccountMail`) queues them.
- Audit: `../audit` supplies `BACKUP_CODE_FACTOR`. `@infrastructure/observability/audit` supplies `recordAudit` and `AuditAction`.
- Responses: `@infrastructure/http/response` supplies `generateReject`, `generateRateLimited` and `generateSuccess`, plus the response types. `../cooldown` supplies `resendTooSoon`.
- Two-factor registry: `../two-factor` supplies handlers, `orderedEntries`, `checkDeliveredCode`, `deliveryCooldownRemaining`, `lockLengthMs`, and the `DELIVERED_CODE_RESEND_SECONDS` and `MFA_MAX_TOTAL_FAILURES` constants.
- Persistence: `@infrastructure/persistence/versioning` supplies `isLostRace`. `saveSpent` also persists the user's two-factor methods through the users module's account service.
- Infrastructure: `@infrastructure/i18n` (`t`) supplies the localized messages, and `@infrastructure/adapters/logger` logs warnings.
- Time: `@domain-primitives/time` supplies `MINUTE_MS` for `notifyLocked`.
- Consumers: the neighbor modules `two-factor-challenge`, `two-factor-enrollment`, `two-factor-lockout` and `reauth` are in the same service family, so they are likely callers. The visible content does not show their imports.

## Notes
- The audit metadata key is `factor`, not `backupCode`, because the audit scrubber redacts any key containing "backupcode".
- `summarize` deliberately omits `enrolledAt`, so a caller who has only a challenge cannot learn when a factor was armed. `twoFactorStatus` adds it for the authenticated owner.
- `saveSpent` skips the write when nothing changed (for example a wrong or replayed TOTP). This stops bursts of misses colliding with each other or with the one correct code. Dropping the write for a delivered code would turn its attempt ceiling into no ceiling.
- The resend cooldown is enforced inside `deliverArmedCode`, not only by the route limiter, because these paths send mail on a caller's say-so.
- An unarmed method and an unknown one get the same 422, so a wrong guess teaches nothing. An armed method in cooldown does reveal that it is armed.
- `RESEND_TOO_SOON_CODE` is module-private by convention. Clients read the code from the response.
