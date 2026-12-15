---
source: docker/observability/prometheus.app-scrape.yaml
source_sha256: b569e472e899cde47684f09e0b7b7dcc0eefc753b66fa9773e0d2bd07f80cbe2
context_sha256: abbc0eb8b30be536b1e2eb4601dbea7179ba3fa2d41ef4a14a1bbf58b2fb80b5
generated_at: 2026-12-14T09:42:15.346549+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.app-scrape.yaml

## Purpose
Defines the app's Prometheus scrape jobs for the dev `observability` profile. It is loaded through `scrape_config_files` in `prometheus.config.yaml` and covers the API, the queue worker (two roles), and the OTel collector's two metrics endpoints.

## Key elements
- **`api` job**: scrapes `app:3000` at `/observability/metrics` with a Bearer token read from `/etc/prometheus/secrets/metrics-token`. A relabel rule sets `instance` to `api`.
- **`worker` job**: scrapes `worker:3010` (`instance: worker`) and `worker-heavy:3010` (`instance: worker-heavy`) at the same path, using the same token file.
- **`otel-collector` job**: scrapes `otel-collector:8888/metrics`, the collector's self-observability metrics (queue, exporter health).
- **`otel-collector-spanmetrics` job**: scrapes `otel-collector:8889/metrics`, the metrics the collector derives from traces (the `traces_service_graph_request_*` family from its servicegraph connector).

## Relationships
- **`prometheus.config.yaml`**: includes this file through `scrape_config_files`.
- **`otel-collector.config.yaml`**: the collector produces the endpoints scraped on ports 8888 and 8889. The 8889 job carries the servicegraph-derived metrics.
- **`prometheus.alert-rules.root.yaml`**: the `worker` job exists so the `QueueJobsParked` and `WorkerDown` alerts can fire. `WebhookDeliveriesFailingEverywhere` also depends on it. The counters behind `QueueJobsParked` (`queue_jobs_dead_lettered_total`) and `WebhookDeliveriesFailingEverywhere` (`webhook_delivery_attempts_total`) move only in the worker.

## Notes
- **Hardcoded ports**: Prometheus does no variable substitution and cannot read `.env`. `app:3000` is a literal that must equal `NODE_PORT`, and `worker:3010` must equal `NODE_WORKER_PORT`. If `NODE_PORT` changes alone, the target goes DOWN with a connection error, which looks like an API outage rather than a stale scrape config.
- **Metrics auth**: `/observability/metrics` is no longer public, because it exposes request volumes, error rates, latency percentiles and login counters. Prometheus cannot hold a JWT, so it uses a static bearer credential via `credentials_file`.
- **Token file**: `npm run setup` writes the file with the API's `NODE_METRICS_TOKEN`, and `compose.override.yaml` mounts it read-only. Prometheus re-reads it on every scrape, so rotating the token needs no restart on the Prometheus side.
- **Collector ports**: the two collector jobs are separate because 8888 answers "is the collector healthy" and 8889 answers "what did it compute". Neither collector job uses authorization.
