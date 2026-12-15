---
source: src/modules/observability/alerts.yaml
source_sha256: 5ff1e7e8d3c80cf0aee9c31027bd129ee0fa7199c90ec032aec926b80db6d887
context_sha256: 8fc7581b561b18d0ac1f4bef28ad725918911c41ea0b22e6a466cfe5305bd55b
generated_at: 2026-12-14T12:08:10.406611+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/alerts.yaml

## Purpose
Defines the observability module's Prometheus alert rules. `npm run regenerate` joins this file with other modules' alert groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The root file owns the header and any other groups.

## Key elements
- **Group `observability.rules`**: the only rule group in this file.
- **Alert `MetricsTokenGuessed`**:
  - **Expression**: `sum(increase(security_events_total{event="security.metrics_token.invalid"}[15m])) > 0`. It fires when at least one invalid metrics-token security event was counted in the last 15 minutes.
  - **`for: 0m`**: it fires immediately, with no pending delay.
  - **Severity**: `warning`.
  - **Annotations**: the summary says the metrics endpoint received a wrong bearer token. The description says `security.metrics_token.invalid` fired in the last 15 minutes and that, if the scraper is your own, its token is stale.

## Relationships
- `src/modules/observability/alerts.test.yaml` is the companion test file for these rules.

## Notes
- The file's header comment says `npm run regenerate` joins this file into `docker/observability/prometheus.alert-rules.yaml`. Change this file and regenerate rather than editing the generated output by hand.
- Don't add a header or other groups here. The root owns them.
- Prometheus is the only legitimate sender of the token, so any invalid-token event may be a guess. It may also be your own scraper with a stale token.
