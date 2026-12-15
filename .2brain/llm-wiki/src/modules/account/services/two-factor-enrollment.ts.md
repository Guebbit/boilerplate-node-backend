---
source: src/modules/account/services/two-factor-enrollment.ts
source_sha256: f3b2efea5b463e2a651e815fec1ce4d8a1c8088f0853ce2750a8d09f57f21747
context_sha256: bf5cffd79ccc212afe45885a9c6b5d5c07934c6f2866b4d084cd70c64f11e693
generated_at: 2026-12-14T11:24:42.336191+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-enrollment.ts

## Purpose
Service functions for managing an account's second factors: reporting status, enrolling a method, arming it, removing one or all, and minting backup codes. It decides which method entry to load and when the account-level 2FA flag flips. Each method's own rules live in `../two-factor/registry`.

## Key elements
- `entryFor(user, method)`: returns the user's `twoFactorMethods` entry for a method, pushing an empty one if none exists. It reads the entry back from the array so the caller gets the hydrated Mongoose subdocument.
- `isArmedAuthenticator(entry)`: true for a `totp` entry with `enrolledAt` set.
- `PENDING_AUTHENTICATOR_TTL_MS`: 10 minutes, the time a replacement authenticator secret may wait for its confirm.
- `writeRemoval(user, options, hadAuthenticator)`: writes a factor removal through `accountUserService.writeTwoFactorOutcome` inside `announceInTransaction`.
  - If the account lost its last armed authenticator app and holds a tenant or platform role, it emits `ACCOUNT_AUTHENTICATOR_REMOVED` in the same transaction.
  - It adopts the outcome onto the loaded user only after the commit.
- `twoFactorStatus(userId)`: handles `GET /account/2fa`.
  - It returns whether 2FA is enabled and the armed methods with `enrolledAt`.
  - It also returns the methods still available with their eligibility, `backupCodesRemaining`, and `factorsOff: true` once `mfaTotalFailures` reaches `MFA_MAX_TOTAL_FAILURES`.
- `setupTwoFactorMethod(userId, method, code, context)`: handles `POST /account/2fa/methods/{method}/setup`.
  - It rejects an unknown method with 404 and an ineligible one with 422.
  - It rejects a re-setup of an already armed delivered method with 422.
  - The first factor needs no code. Once any factor is armed, a factor code or backup code is required, and it is verified via `verifyArmedFactor`/`settleVerdict`.
  - The outcome is audited as `AUTH_2FA_SETUP`.
- `beginReplace`: restarts an armed authenticator app by minting a new secret into a scratch entry. It parks that secret as `pendingAuthenticator` beside the armed entry, which stays untouched. A lost race returns 422 `not-enabled`.
- `beginSetup`: the enrollment step after authorization. It routes an armed method to `beginReplace`. Otherwise it applies the delivery cooldown (`tooSoon`) and has the handler mint its pending secret or code.
- The file continues beyond what is shown here, and it imports further functionality for arming, removal and backup codes. See the file for those.

## Relationships
- `@modules/access` (`accessService`) and `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`): decide whether a removal concerns a staff account.
- `@kernel/outbox` (`announceInTransaction`) and `../events`: carry the authenticator-removed event atomically with the write. The `api-keys` module consumes it to revoke keys minted under the app.
- `../audit` (`accountAuditActions`): audit action names, applied via `audited`.
- `./caller` (`withOwnAccount`): loads the caller's own account for each operation.
- `./two-factor-outcomes` and `./two-factor-lockout`: helpers for armed entries, summaries, cooldown rejections, auditing, and code verification with lockout handling.
- `../two-factor`: the handler registry and primitives (backup codes, TOTP, cooldown, `MFA_MAX_TOTAL_FAILURES`).
- `@infrastructure/http/response` and `@infrastructure/http/errors`: build responses (`generateSuccess`/`generateReject`) and map database errors (`rejectDatabaseEnvelope('auth', …)`).
- `@infrastructure/persistence/versioning` (`isLostRace`): detects concurrent modification.
- `@infrastructure/i18n` (`t`): localized rejection messages.
- `@domain-primitives/time` (`MINUTE_MS`): the TTL constant.
- `@modules/users` and `accountUserService`: the user document type and the writes to it.

## Notes
- Removal ordering: roles are read before the update inside the transaction callback, and the loaded user is adopted only after commit, so a retried callback plans the same write again. A failed outbox insert aborts the removal, so the factor stays armed and no event is emitted.
- `setupTwoFactorMethod` rejects an armed delivered method before checking any code, so the refusal costs no wrong-code attempt.
- Restarting an armed authenticator never disarms it. An abandoned replace leaves the working app in place.
- The setup route is documented as requiring fresh critical auth, enforced by the route guard.
- `factorsOff` appears only at the failure stop. The app and emailed codes are skipped, not removed.
