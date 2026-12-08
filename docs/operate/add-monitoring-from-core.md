---
type: task
audience: [operator]
---

# Add the app layer from core

The empty tier watches the host: Prometheus, Alertmanager and node_exporter under the `monitoring` profile, Loki and Alloy under `logs`, and the alert routing. What it does not have is the app layer: the metrics route, the scrape of the app, the app's alert rules and the tools that read traces. This page lists what the `core` tier has, so you can copy it in when you want it.

For the host layer, see [Monitoring and alerts](./first-deploy-monitoring.md#monitoring-and-alerts).

## What empty keeps

- **The host monitoring.** The `monitoring` and `logs` profiles in `compose.production.yaml`, the `observability` profile in `compose.override.yaml`, the host alert rules and the alert routing. See [Prometheus](./prometheus.md), [Loki](./loki.md) and [Gatus](./gatus.md).
- **The metric collection.** The app and the worker still count their metrics in memory (`src/infrastructure/observability/metrics-*.ts`, the names in `shared/rules/metrics.yaml`). Nothing publishes them.
- **OpenTelemetry.** Traces leave the app only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set. See [OpenTelemetry](./opentelemetry.md).
- **Browser telemetry (the frontend's Faro SDK)** stays off while `VITE_FARO_URL` is empty; it needs core's Alloy receiver to have anywhere to post, and in production that Alloy also needs core's `docker/proxy/faro.nginx.conf`. <!-- doc-paths:ignore -->
- **The probes.** `GET /livez` and `GET /readyz`, on the API and on the worker. See [Health checks](./health-checks.md).

## What core has and empty does not

| Piece                     | Where it lives on `core`                                                                                                                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The metrics route         | the `observability` module (`src/modules/observability`): `GET /observability/metrics` on the API, and the same on the worker through its `workerMounts`                                                             | <!-- doc-paths:ignore --> |
| The scrape credential     | `NODE_METRICS_TOKEN` (secret `metrics_token`), written for Prometheus by `npm run setup`                                                                                                                             |
| The app's scrape jobs     | `docker/observability/prometheus.app-scrape.yaml` (dev) and `prometheus.app-scrape.production.yaml`, each mounted at `/etc/prometheus/scrape.d/app.yml` in its Prometheus; the host config already reads that folder | <!-- doc-paths:ignore --> |
| The app's alert rules     | `docker/observability/prometheus.alert-rules*.yaml`, built by `scripts/contracts/alert-rules-bundle.ts` from each module's `alerts.yaml` and `alerts.test.yaml`, and mounted at `/etc/prometheus/rules/alerts.yml`   | <!-- doc-paths:ignore --> |
| Their CI check            | the `Check and test the app rules` step of the `alert-rules` job in `.github/workflows/ci.yml`, which runs where the `observability` module is                                                                       |
| The trace and chart tools | Tempo, the OTel collector and Grafana in the `observability` profile of `compose.override.yaml`, with their configs under `docker/observability/`                                                                    |
| Browser telemetry         | the `faro` profile in `compose.production.yaml` (it needs `logs`), `alloy.faro.production.alloy` and `loki.faro.rules.yaml`                                                                                          | <!-- doc-paths:ignore --> |

## How to add it

1. Copy the `observability` module from `core` (its `dependsOn` modules come with it) and run `npm run regenerate`, which registers it.
2. Copy the files in the table that you want, and the compose mounts and services that name them. Take a tool's compose service and its config together: each config names the others.
3. Run `npm run regenerate`, then `npm run setup` for the metrics token.

The pages that describe each tool on `core` are the ones under `docs/operate/` there: Grafana, Tempo and the observability reference.

## Read next

- [Monitoring and alerts](./first-deploy-monitoring.md#monitoring-and-alerts)
- [OpenTelemetry](./opentelemetry.md)
- [Health checks](./health-checks.md)
