---
source: src/modules/account/tests/integration/two-factor-trail.test.ts
source_sha256: ba9e935e5c2d94a9a47e73a5e2e69cd46d22b8febab282fdf77a30d12a0cdaf9
context_sha256: e8f38acb40e606bdcd678f6a2f5cd166aea4bb78f1a548b426daccb4ca35f554
generated_at: 2026-12-14T11:37:39.313539+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/two-factor-trail.test.ts

## Purpose
Integration test suite for the audit and notification trail that two-factor authentication leaves. It checks that actions proven with a backup code are marked on the audit row with `factor: 'backup-code'` and mail the owner a notice with the codes left. App (TOTP) codes do neither. It also checks that setup, disable and "login code mailed" actions are audited. Audit rows are captured at the sink, after the credential scrubber has run.

## Key elements
- `mockOutbox`: array filled by a `jest.mock` of `enqueueEmail` in `@infrastructure/adapters/mailer`. Every other mailer export stays real. It is named `mock*` because `jest.mock` is hoisted.
- `rows`, `rowsOf(action)`: audit entries captured by a sink registered through `registerAuditSink`, filtered by action.
- `mailsOf(template)`: queued mails filtered by template.
- `signedIn()`: creates a verified user, logs in, runs TOTP setup and confirm, then calls `forgetSessionEpoch`. It then clears `rows` and the outbox and registers the audit sink. It returns `{ user, bearer, secret, backupCodes }`.
- `loginWith(email, code)`: two-step login (`/account/login`, then `/account/login/2fa`).
- `reauth(bearer, otp)`: `POST /account/reauth` with the password and an OTP.
- `setup(bearer, body)`: `POST /account/2fa/methods/totp/setup`.
- Test groups:
  - **Backup-code sign-in:** the login row has `{ factor: 'backup-code' }` metadata and a "Backup codes left: 9." mail is sent. An app code leaves the metadata undefined and sends no mail.
  - **Re-check:** the row has `{ method: 'password', factor: 'backup-code' }` and one mail is sent. An app code gives `{ method: 'password' }` and no mail. The response body must not expose `byBackupCode`.
  - **Regenerating backup codes:** the row has `{ method: 'all', factor: 'backup-code' }`. Only the `account.two-factor-changed` mail is sent, not the backup-code-used mail.
  - **Starting a setup:** audited on success (200), wrong code, missing code (422) and a locked account (429).
  - **Disabling 2FA:** audited with `method: 'all'` and the backup-code factor.
  - **Login code mailed:** `/account/login/2fa/send` with the `email` method writes an `AUTH_2FA_CODE_SENT` row.

## Relationships
- `@infrastructure/observability/audit` (`src/infrastructure/observability/audit.ts`): provides `registerAuditSink` and the `AuditEntry` type.
- `../../audit` (`src/modules/account/audit.ts`): provides `accountAuditActions`, the action names asserted on.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`): provides `createUser`, `userRepository` and `PLAIN_PASSWORD`. The lockout test uses `userRepository` to set `mfaFailures` and `mfaLockedUntil` on the user.
- `@modules/users/friends/account` (`src/modules/users/friends/account.ts`): provides `accountUserService`, which the last test uses to enroll the email method directly.
- `src/modules/users/repository.ts` is a neighbor through the factories and the `userRepository` it provides.
- `tests/support/*`:
  - `api` and `http`: the request helper.
  - `setup-test-db`: database lifecycle.
  - `environment`: sets `NODE_MAIL_TRANSPORT: 'outbox'`.
  - `totp`: `codeFor(secret, offset)`.
  - `session-epoch`: `forgetSessionEpoch`.
- `src/modules/account/tests/unit/two-factor.test.ts` is a related unit-level neighbor. The file doesn't reference it directly.

## Notes
- Metadata uses the key `factor` because the scrubber redacts any key containing "backupcode".
- `signedIn()` registers the audit sink only after setup and confirm. Earlier setup and confirm rows are therefore not captured.
- The final test registers the sink itself and does not use `signedIn()`.
- The `codeFor(secret, 1)` calls use a different offset from the `0` used during confirm. This is presumably to avoid reusing the confirm-time code, but the file doesn't say so.
