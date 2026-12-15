---
source: docker/observability/grafana.datasources.yaml
source_sha256: f6ba9f74df9d28a1dc4aeaf3ca7e71c0de22bb41535843ea27654e80a3397c22
context_sha256: ceb099f286c775da244d7fbc6c8be26ae3a54b89587e1ffd28535ea7f02083a9
generated_at: 2026-12-14T09:40:10.082751+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/grafana.datasources.yaml

## Purpose
Grafana datasource provisioning file (`apiVersion: 1`). It declares the Tempo, Prometheus, and Loki datasources so Grafana connects to them automatically on every container start, with no manual UI setup.

## Key elements
- **Tempo** (`uid: tempo`, `http://tempo:3200`): trace queries. It is the default datasource (`isDefault: true`).
  - `serviceMap.datasourceUid: prometheus`: service graph links read their metrics from Prometheus.
  - `tracesToLogsV2`: the "view logs for this trace" jump into Loki (`datasourceUid: loki`). It filters by trace ID, not by span ID. `tags` maps the span attribute `service.name` to the Loki stream label `service`.
- **Prometheus** (`uid: prometheus`, `http://prometheus:9090`): metrics and alert rule visualizations. Uses `httpMethod: GET`.
- **Loki** (`uid: loki`, `http://loki:3100`): structured log search.
  - `derivedFields`: a `TraceID` field extracted from log lines with the regex `"trace_id":"(\w+)"`. It links to the Tempo datasource using `$${__value.raw}`.
- All three use `access: proxy` and address their backends by Docker service hostname.

## Relationships
- `loki.config.yaml` configures the Loki server that the `http://loki:3100` datasource points to.
- `compose.override.yaml` presumably supplies the Grafana container and the `tempo`, `prometheus` and `loki` hostnames that these URLs rely on. The datasource file itself only references those hostnames.
- `grafana.dashboard-providers.yaml` is the sibling provisioning file for dashboards. Dashboards can refer to the datasource UIDs defined here (`tempo`, `prometheus`, `loki`).

## Notes
- The `tags` mapping in `tracesToLogsV2` is required. If it is omitted, Grafana falls back to its default tag set (cluster, hostname, namespace, pod, `service.name`) and queries `{service_name="api"}`. This stack never sets that label, so the panel opens empty with no error.
- The `service` label is promoted by Alloy from the `service` field that Winston stamps on every record. Alloy also attaches it to frontend telemetry, so one mapping covers both halves of a stitched trace.
- The service graph series that `serviceMap` reads from Prometheus are derived by the collector's servicegraph connector. This file only selects which Prometheus to read them from.
- `trace_id` is the OpenTelemetry Logs Data Model name. Keep it as written, because the logger renames only the other fields.
- `$${__value.raw}` uses a doubled `$`, which escapes Grafana's provisioning-time environment variable expansion so that Grafana receives a literal `${__value.raw}` template.
- The datasource UIDs are referenced across the file (`prometheus`, `loki`, `tempo`). Renaming one requires updating every reference to it.
