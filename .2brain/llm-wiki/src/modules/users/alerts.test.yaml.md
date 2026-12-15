---
source: src/modules/users/alerts.test.yaml
source_sha256: 064f40a3fcdd625f27a33d353aa6a7d547333139c3f1ba629550ac270df49b69
context_sha256: d99f3cade66b5fb2218c47da40ac953e5742963fa5ea8c46e01859c49eb8a311
generated_at: 2026-12-14T12:14:30.135972+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/alerts.test.yaml

## Purpose
Promtool-style unit test cases for the alert rules in `src/modules/users/alerts.yaml`. The header says `npm run regenerate` joins this file into `docker/observability/prometheus.alert-rules.test.yaml`. The file holds cases only. `rule_files` and the evaluation interval belong to that root file.

## Key elements
- **Test 1 (fires):**
  - Series `users_phone_unreadable_total` has values `0 0 1 1 1` at a 1m interval.
  - At `eval_time: 4m`, `UserPhoneUnreadable` is expected with label `severity: warning`.
  - Expected annotations are a summary ("A stored phone number could not be read") and a description. The description says the counter rose in the last 15 minutes. It gives two causes: an encryption key dropped from the ring, or a value copied to another account. It also says the account pages leave the phone out and a data export of that account fails. It points to `docs/operate/key-rotation.md`.
- **Test 2 (silent):**
  - The series is `0x30`, a constant 0 for 31 samples at a 1m interval.
  - At `eval_time: 20m`, `UserPhoneUnreadable` is expected to produce no alerts (`exp_alerts: []`).

## Relationships
- Tests the `UserPhoneUnreadable` rule in `src/modules/users/alerts.yaml`. The alert name, severity, summary and description here must match what that rule defines.

## Notes
- The annotation text is compared exactly, so any wording change in `alerts.yaml` has to be copied here.
- Do not add `rule_files` or a global interval here. The root file sets them.
