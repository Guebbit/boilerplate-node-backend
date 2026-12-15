---
source: src/modules/api-keys/alerts.yaml
source_sha256: 170ba4f560e69a680958f3d2e7947f441a0d62c9d02836cffebac6a22876cb99
context_sha256: d4672e9c7bf5f405ab39a549cabab3d9b51a8ddb08474b06b43a9e9b47a2d4ff
generated_at: 2026-12-14T11:44:27.399409+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/alerts.yaml

## Purpose
Defines the Prometheus alert rules owned by the api-keys module. Per the file's header comment, `npm run regenerate` joins these groups into a root-level combined alert-rules file. The file holds rules only. The header and any other groups belong to the root file.

## Key elements
- **Group `api-keys.rules`**: the only rule group in the file.
- **Alert `RevokedApiKeyUsed`**:
  - Expression: `sum(increase(security_events_total{event="security.api_key.revoked"}[15m])) > 0`. It fires when the `security.api_key.revoked` security event count increased in the last 15 minutes.
  - `for: 0m`: it fires immediately, with no pending period.
  - Severity label: `warning`.
  - Annotations: a `summary` ("A revoked API key was presented with its real secret") and a `description` saying that whoever holds the key was not told it was revoked.

## Relationships
- `alerts.test.yaml` sits next to this file and is its test companion. This page doesn't describe its contents.

## Notes
- Any rate above zero triggers the alert. The comments explain why: the secret was correct, so someone still holds a retired or leaked key that was revoked too late.
- Edit this file, not the generated combined rules file, and rerun `npm run regenerate` afterward.
