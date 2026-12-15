---
source: src/modules/api-keys/alerts.test.yaml
source_sha256: c6b584096bcebceb67a5a47e0110444a257be7e562e20065b9817d8f6ec4e42c
context_sha256: e84600bcaa7cad2429d627759ca64194321e7e2f12bd9db5f24d3d98e91a0123
generated_at: 2026-12-14T11:44:18.003529+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/alerts.test.yaml

## Purpose
Promtool-style unit test cases for the alert rules defined in `src/modules/api-keys/alerts.yaml`. The header says the cases are joined into a root test file by `npm run regenerate`. This file holds test cases only. `rule_files` and the evaluation interval belong to the root file.

## Key elements
- **`tests` list**: one test case with `interval: 1m`.
- **`input_series`**: the series `security_events_total{event="security.api_key.revoked"}` with values `0 0 1 1 1 1`. The counter goes from 0 to 1 at the third sample.
- **`alert_rule_test`**: at `eval_time: 5m`, it expects the `RevokedApiKeyUsed` alert to fire with these values:
  - Label: `severity: warning`.
  - Summary: "A revoked API key was presented with its real secret".
  - Description: "security.api_key.revoked fired in the last 15 minutes — whoever holds the key was not told it was revoked."

## Relationships
- Tests the `RevokedApiKeyUsed` rule in `src/modules/api-keys/alerts.yaml`. The labels and annotations expected here must match that rule.

## Notes
- Don't add `rule_files` or a global interval here. The root file supplies them.
- Changing the rule's severity, summary or description in `alerts.yaml` means updating the expected values here too. Alert-rule tests compare annotations exactly.
- The root file is produced by `npm run regenerate`, so edit this source file and not the generated output.
