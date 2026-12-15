---
source: docker/observability/loki.config.yaml
source_sha256: e6295d26e9f8381a67f7fbd8f876a1dccb6fe24f2849c8a398e28e5315bd7841
context_sha256: 6aee354d870725278d14111752c306742712cb826ded1767cb7d5508aee08401
generated_at: 2026-12-14T09:40:37.546533+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.config.yaml

## Purpose
Single-process, local-mode Loki configuration for the observability Docker stack. Loki needs explicit schema and storage settings even locally, so this file sets up filesystem-backed storage with one week of log retention for quick debugging.

## Key elements
- `auth_enabled: false`: no multi-tenant auth.
- `server`: HTTP API on port `3100` (used by Grafana and Alloy) and gRPC on `9096`.
- `common`: single-node setup. Instance address is `127.0.0.1`, `replication_factor: 1`, and the ring uses an `inmemory` kvstore. Data lives under `/var/loki`, with chunks in `/var/loki/chunks` and rules in `/var/loki/rules`.
- `query_range.results_cache`: embedded in-process cache, 100 MB, to speed up repeated queries.
- `schema_config`: one entry from `2020-10-24` using the `tsdb` store, `filesystem` object store, schema `v13`, and index prefix `index_` with a 24h period.
- `ruler.alertmanager_url`: `http://alertmanager:9093`, the target for alerts fired by Loki rules.
- `limits_config.retention_period`: `168h` (7 days).
- `compactor`: working directory `/var/loki/compactor`, `retention_enabled: true`, and `delete_request_store: filesystem`. The compactor is what enforces the retention period.

## Relationships
- `loki.app.rules.yaml` and `loki.faro.rules.yaml`: the alerting rule files that the ruler evaluates. The ruler reads rules from `/var/loki/rules` (the configured rules directory).
- `alertmanager.config.template.yaml`: configures the Alertmanager that the ruler's alertmanager URL points at (port `9093`).
- `grafana.datasources.yaml`: Grafana reaches Loki over the HTTP port `3100` configured here.

## Notes
- The ruler setting is described as forwarding alerts "when used". Rules only fire if rule files are present in the rules directory.
- Retention only takes effect because `compactor.retention_enabled` is true. The `retention_period` alone would not delete anything.
- The in-memory ring and `127.0.0.1` instance address mean this config is not suitable for a multi-node or production deployment.
