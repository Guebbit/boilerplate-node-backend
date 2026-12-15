---
source: src/modules/account/metrics.ts
source_sha256: 7bfa9b97557d4989292ce977e9e6d8dbd57ff3c19055b381f325a5268c5f2849
context_sha256: c2d73640c782fa625d61ed66df1de1f20d06a4ec8d2c6bec1b654ba5c9a210ed
generated_at: 2026-12-14T11:14:45.354864+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/metrics.ts

## Purpose
Declares the account/auth domain's Prometheus counters (via `prom-client`) and registers them on the shared `metricsRegistry`. A single `/metrics` scrape therefore carries them alongside the HTTP metrics. Nothing imports them to read them. `GET /observability/metrics/overview` finds them by metric name on the registry. Most counters use a `status` label so each works as both a volume and a success-ratio signal.

## Key elements
All exports are `Counter`s registered on `metricsRegistry`. Labels are declared `as const`, so `inc({...})` is type-checked.

**Core auth flows** (label `status`):
- `authLoginTotal` (`auth_login_total`): login attempts. The failure series is the credential-stuffing signal.
- `authSignupTotal` (`auth_signup_total`): sign-up attempts.
- `authPasswordResetTotal` (`auth_password_reset_total`): password-reset *requests* only.
- `authPasswordResetConfirmTotal` (`auth_password_reset_confirm_total`): the token-spending confirmation step.
- `authRefreshTotal` (`auth_refresh_total`): refresh-token operations.
- `authPasswordChangeTotal` (`auth_password_change_total`): authenticated password change, kept separate from reset.
- `authReauthTotal` (`auth_reauth_total`): step-up re-authentication. A failure means a live session could not produce its password.

**Email and account lifecycle** (label `status`):
- `authEmailVerifyTotal` (`auth_email_verify_total`): email-verification confirmations. The send is not counted.
- `authEmailChangeConfirmTotal` (`auth_email_change_confirm_total`): email-change confirmations.
- `authEmailChangeUndoTotal` (`auth_email_change_undo_total`): email-change undos, from the old address's link.
- `authAccountDeleteTotal` (`auth_account_delete_total`): status is one of `scheduled`, `canceled`, `purged` or `failure`.

**Two-factor**:
- `authTwoFactorEnrollTotal` (`auth_two_factor_enroll_total`): enrollment confirmations. Labels are `method` and `status`.
- `authTwoFactorCodeSentTotal` (`auth_two_factor_code_sent_total`): login codes sent. Labels are `method` and `status`. A spike with no matching rise in the challenge counter suggests abuse of the send endpoint.
- `authTwoFactorDisableTotal` (`auth_two_factor_disable_total`): disable attempts. Labels are `method` and `status`.
- `authTwoFactorChallengeTotal` (`auth_two_factor_challenge_total`): login-time 2FA challenge. Label is `status`.
- `authTwoFactorBackupCodesRegenerateTotal` (`auth_two_factor_backup_codes_regenerate_total`): backup-code regeneration. Label is `status`.
- `authTwoFactorSecretUnreadableTotal` (`auth_two_factor_secret_unreadable_total`): authenticator secrets that could not be decrypted. It has no labels, and any increase is alert-worthy.

**Other**:
- `authOauthTotal` (`auth_oauth_total`): OAuth login/signup. Labels are `provider` and `status`. It is separate from `authLoginTotal`.
- `authOneTimeTokenRejectedTotal` (`auth_one_time_token_rejected_total`): refused one-time link tokens. Label is `flow`.
- `authRefreshReuseTotal` (`auth_refresh_token_reuse_detected_total`): refresh-token reuse outside the grace window. It has no labels. Each increment also revoked the account's whole refresh set.
- `accountExportFailedTotal` (`account_export_failed_total`): failed data-export builds. It has no labels.

## Relationships
- Imports `metricsRegistry` from `src/infrastructure/observability/metrics-registry.ts` and registers every counter on it.
- The account controllers listed as neighbors are the consumers that increment these counters. These are `delete-account`, `get-oauth-callback`, `get-refresh-token`, `post-2fa-backup-codes`, `post-2fa-confirm`, `post-2fa-disable`, `post-2fa-method-remove`, `post-email-change-confirm`, `post-email-change-undo`, `post-login-2fa-send`, `post-login-2fa`, `post-password-change`, `post-reauth` and `post-reset-confirm`. The file doesn't say which controller drives which counter.

## Notes
- Naming follows `<domain>_<subject>_total`.
- `authOneTimeTokenRejectedTotal` is pre-initialised to 0 at module load for the flows `password_reset`, `email_verify`, `email_change`, `email_change_undo` and `account_restore`. This lets an `increase()` alert see the first refusal after a restart. The flow values are meant to be literals, never request data. The comment ties them to `OneTimeTokenFlow` in `src/modules/account/services/tokens.ts`.
- Related flows get separate counters on purpose. Examples are reset request vs. confirm, verify vs. email-change, and confirm vs. undo. Merging them would blur what each series measures.
