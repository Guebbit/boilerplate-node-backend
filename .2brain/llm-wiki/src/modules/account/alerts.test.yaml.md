---
source: src/modules/account/alerts.test.yaml
source_sha256: d38c7552055dc4046d95c0ec4e840b27a58f80ffee5ed3bee0fefee83779dd6a
context_sha256: 6aa447bbcbbb5fec6fe6e88c24c5b886db1456cdc177906f9dee378e03622298
generated_at: 2026-12-14T11:09:14.022442+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/alerts.test.yaml

## Purpose
Prometheus alert-rule unit tests for the rules defined in `src/modules/account/alerts.yaml`. The file holds test cases only. Per its header comment, `npm run regenerate` joins it into `docker/observability/prometheus.alert-rules.test.yaml`. That root file owns `rule_files` and the evaluation interval.

## Key elements
Each entry under `tests:` uses a 1m interval, feeds `input_series`, and asserts `alert_rule_test` results (`alertname`, `eval_time`, `exp_alerts`).

- **AccountExportFailing**: fires (severity `warning`) at 6m when `account_export_failed_total` goes 0→1. A flat-zero series expects no alerts.
- **LoginFailureRate**: `auth_login_total{status="failure"}` growing 120 per step, checked at 15m. Expects a warning.
- **LoginFailureShare**: failures grow 60 per step against successes at 6 per step, checked at 30m. Expects a warning.
- **TwoFactorChallengeFailures**: `auth_two_factor_challenge_total{status="failure"}` growing 12 per step, checked at 25m. Expects a warning.
- **TwoFactorDisableFailures**: `auth_two_factor_disable_total{method="totp",status="failure"}` steps 0→1, checked at 5m.
- **TwoFactorSecretUnreadable**: fires when `auth_two_factor_secret_unreadable_total` steps 0→1. A flat-zero series expects no alerts.
- **OneTimeTokenGuessing**: `auth_one_time_token_rejected_total{flow="password_reset"}` jumps 0→30. Expects a warning that also carries the `flow: password_reset` label.
- **RefreshTokenReuse**: `auth_refresh_token_reuse_detected_total` steps 0→1. Expects a warning.

## Relationships
- Tests the alerts in `src/modules/account/alerts.yaml`. The `alertname` values, severity labels, and summary/description annotations here must match that file's rules.

## Notes
- Negative (no-alert) cases exist only for `AccountExportFailing` and `TwoFactorSecretUnreadable`. The other alerts have only firing cases.
- Annotation text is asserted verbatim, so any wording change in `src/modules/account/alerts.yaml` requires updating the matching test here.
- Series use Prometheus unit-test notation: `0+120x20` means start at 0 and add 120 per step for 20 steps. `0x8` means a flat run of zeros.
- Don't add `rule_files` or a global interval here, since the root file owns them.
