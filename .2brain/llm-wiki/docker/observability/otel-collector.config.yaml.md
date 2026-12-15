---
source: docker/observability/otel-collector.config.yaml
source_sha256: 337e07af740009eb688228a6567ce48b7292d978f10d070c850a126ce4d2a82d
context_sha256: 330be5e7aedebb1e0a9a4e4c52258db23529dc05d118644f3a35888823b7262f
generated_at: 2026-12-14T09:40:55.983366+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/otel-collector.config.yaml

## Purpose
Configuration for the OpenTelemetry Collector, which acts as the telemetry gateway between the app and the observability backends. It receives OTLP traces from the app, forwards them to Tempo, and also derives service-graph metrics from those spans for Prometheus to scrape.

## Key elements
- **`receivers.otlp`**: accepts OTLP over HTTP on `0.0.0.0:4318` (the app's path) and gRPC on `0.0.0.0:4317`.
- **`processors.batch`**: batches spans before export to cut chattiness and improve throughput.
- **`connectors.service_graph`**: pairs client and server spans to derive inter-service request rate, error rate and latency (the `traces_service_graph_request_*` metrics). It uses latency histogram buckets from 0.01s to 10s. Its store has `ttl: 10s` and `max_items: 10000`. Client spans with no matching server span within the TTL are dropped as unpaired.
- **`exporters.otlp_grpc/tempo`**: sends traces to `tempo:4317` over the Docker network with `tls.insecure: true`.
- **`exporters.prometheus`**: a pull endpoint on `0.0.0.0:8889` that serves the derived metrics.
- **`service.telemetry.metrics.readers`**: a pull reader that exposes the collector's own metrics in Prometheus format on `0.0.0.0:8888`.
- **`service.pipelines`**:
  - `traces`: `otlp` → `batch` → `[otlp_grpc/tempo, service_graph]`.
  - `metrics/servicegraph`: `service_graph` → `prometheus`.

## Relationships
- **`prometheus.app-scrape.yaml`**: Prometheus scrapes this collector at two targets. Job `otel-collector-spanmetrics` scrapes the `:8889` service-graph endpoint, and job `otel-collector` scrapes the internal telemetry on `:8888`.
- **`tempo.config.yaml`**: Tempo is the trace backend. The collector exports to `tempo:4317`, so Tempo has to accept OTLP gRPC there.

## Notes
- The `service_graph` connector is what populates Grafana's Tempo Service Graph tab. Without it the tab renders empty, with no error.
- The `service.telemetry` block is required. Since collector v0.104 the internal telemetry endpoint defaults to `localhost:8888`, which is unreachable from Prometheus in another container, so the target would sit DOWN. The `readers` form is used because the `address:` shorthand was removed in 0.162.
- Ports 8888 (collector health) and 8889 (derived metrics) are deliberately separate so that "is the collector healthy" and "what did it derive" are different scrape targets.
- Both exporters on the `traces` pipeline receive every span. Tempo stores them, while the connector only counts them and discards them.
- Binding to `0.0.0.0` is accepted because nothing in the compose stack is published outside the host.
