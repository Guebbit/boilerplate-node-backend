---
source: src/modules/audit-logs/alerts.yaml
source_sha256: 79e90424f6f0a4f2b83c0f21dfb26da463d4a9244306bf35f0a7e44cc196491a
context_sha256: 696333d8974916a8896f39f690fbccbdbe099ebf20daa88a10aed7df38d7b931
generated_at: 2026-12-14T11:49:01.751223+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/alerts.yaml

## Purpose
Defines the Prometheus alert rules for the audit-logs module. `npm run regenerate` joins this file's groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The header and any other groups belong to the root file.

## Key elements
- **Group `audit-logs.rules`**: the only rule group in the file.
- **Alert `AuditSinkFailing`**:
  - **Expression:** `increase(audit_sink_failures_total[5m]) > 0`.
  - **Timing:** `for: 0m`, so it fires as soon as the counter increases.
  - **Severity:** `critical`.
  - **Summary:** "Audit entries are not being persisted".
  - **Description:** says `GET /observability/audit` is missing entries that the log has.

## Relationships
- `src/modules/audit-logs/alerts.test.yaml` is the companion test file for these rules, going by its name and location. Its contents aren't shown here.

## Notes
- The audit sink fails open on purpose. The `audit_sink_failures_total` counter is the only signal that the queryable audit trail has a hole while the log still has the entry.
- Any increase in a 5-minute window pages immediately, because the threshold is `> 0` and there is no `for` delay.
- Edits belong in this file, not in the generated `docker/observability/prometheus.alert-rules.yaml`, which `npm run regenerate` builds from it.
