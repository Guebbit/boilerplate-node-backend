---
source: src/modules/account/alerts.yaml
source_sha256: 205456023e93c9f4f0585b7472075d7c4f711660e941af3198e7152d745ff156
context_sha256: c737f55483e8039fd20f9bf25aea3f5dba4e29d0f59435a654aa58307f863fed
generated_at: 2026-12-14T11:09:28.536700+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/alerts.yaml

## Purpose
Defines the account module's Prometheus alert rules, mostly around authentication abuse (credential stuffing, stolen passwords/sessions, token guessing) plus a GDPR data-export failure alert. Per its header, `npm run regenerate` joins these groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The header and any other groups belong to the root file.

## Key elements
All rules sit in one group, `account.rules`, and all have `severity: warning`.

- **LoginFailureRate**: `auth_login_total{status="failure"}` summed rate above 1/s over 5m, `for: 5m`.
- **LoginFailureShare**: more than 50% of logins failing over 10m, but only while total login rate is above 0.05/s. `for: 10m`. The floor keeps a stray failure on a quiet night from reading as 100%.
- **TwoFactorChallengeFailures**: `auth_two_factor_challenge_total{status="failure"}` above 0.1/s over 10m. A failed challenge means the password already checked out.
- **TwoFactorDisableFailures**: any increase of `auth_two_factor_disable_total{status="failure"}` in 15m. `for: 0m`.
- **TwoFactorSecretUnreadable**: any increase of `auth_two_factor_secret_unreadable_total` in 15m, which suggests a TOTP key is missing or swapped. `for: 0m`.
- **OneTimeTokenGuessing**: more than 20 rejected one-time tokens in 15m, per `flow` label (`auth_one_time_token_rejected_total`). `for: 0m`.
- **RefreshTokenReuse**: any increase of `auth_refresh_token_reuse_detected_total` in 15m, meaning a rotated refresh token was replayed. `for: 0m`.
- **AccountExportFailing**: any increase of `account_export_failed_total` in 15m, meaning an Art. 15 data-subject request went unanswered. `for: 0m`.

## Relationships
- `shared/rules/metrics.yaml`: not shown in this file, so the exact link is unknown. The alerts query metrics such as `auth_login_total` and `account_export_failed_total`, so it is a likely neighbor for metric definitions.
- `src/modules/account/alerts.test.yaml`: the companion test file for these rules, by its name and location. Its contents are not visible here.

## Notes
- Comments mark the thresholds that depend on traffic (`Tune to your traffic`): the 1/s login failure rate, the 50% share and 0.05/s floor, the 0.1/s 2FA failure rate, and the 20-token burst.
- The `LoginFailureShare` description says "above 3 per minute", which matches the 0.05/s floor in the expression.
- The `for: 0m` rules fire on any nonzero increase over a 15m window, with no further threshold.
- `OneTimeTokenGuessing` is the only rule that aggregates `by (flow)`. Its description templates `{{ $labels.flow }}`.
- The generated `docker/observability/prometheus.alert-rules.yaml` is built from this file by `npm run regenerate`, so edit this file, not the output.
