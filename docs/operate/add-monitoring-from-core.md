---
type: task
audience: [operator]
---

# Add monitoring from core

The empty tier has no monitoring module and no local monitoring tools. This page lists what the `core` tier has, so you can copy it in when you want it.

## What empty keeps

- **The metric collection.** The app and the worker still count their metrics in memory (`src/infrastructure/observability/metrics-*.ts`, the names in `shared/rules/metrics.yaml`). Nothing publishes them.
- **OpenTelemetry.** Traces leave the app only when `OTEL_EXPORTER_OTLP_ENDPOINT` is set. See [OpenTelemetry](./opentelemetry.md).
- **Browser telemetry (the frontend's Faro SDK)** stays off while `VITE_FARO_URL` is empty; it needs core's Alloy receiver to have anywhere to post, and in production that Alloy also needs core's `docker/proxy/faro.nginx.conf`. <!-- doc-paths:ignore -->
- **The probes.** `GET /livez` and `GET /readyz`, on the API and on the worker. See [Health checks](./health-checks.md).

## What core has and empty does not

| Piece                 | Where it lives on `core`                                                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The metrics route     | the `observability` module (`src/modules/observability`): `GET /observability/metrics` on the API, and the same on the worker through its `workerMounts`                   | <!-- doc-paths:ignore --> |
| The scrape credential | `NODE_METRICS_TOKEN` (secret `metrics_token`), written for Prometheus by `npm run setup`                                                                                   |
| The local tools       | the `observability` compose profile in `compose.override.yaml`, and `docker/observability/` (Prometheus, Alertmanager, Grafana, Loki, Tempo, Alloy, Gatus, OTel collector) | <!-- doc-paths:ignore --> |
| The production tools  | the `monitoring` and `faro` profiles in `compose.production.yaml`, and the `alert_*` secrets                                                                               |
| The alert rules       | `docker/observability/prometheus.*-rules*.yaml`, built by `scripts/contracts/alert-rules-bundle.ts` from each module's `alerts.yaml` and `alerts.test.yaml`                | <!-- doc-paths:ignore --> |
| Their CI check        | the `alert-rules` job in `.github/workflows/ci.yml`                                                                                                                        | <!-- doc-paths:ignore --> |

## How to add it

1. Copy the `observability` module from `core` (its `dependsOn` modules come with it) and register it in `src/modules.ts`.
2. Copy the files in the table that you want. Take the compose profile and `docker/observability/` together: each config names the others. <!-- doc-paths:ignore -->
3. Run `npm run regenerate`, then `npm run setup` for the metrics token.

The pages that describe each tool on `core` are the ones under `docs/operate/` there: Prometheus, Alertmanager, Grafana, Loki, Tempo, Gatus and the first-deploy monitoring steps.

## Read next

- [OpenTelemetry](./opentelemetry.md)
- [Health checks](./health-checks.md)
