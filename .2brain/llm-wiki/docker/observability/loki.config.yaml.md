---
source: docker/observability/loki.config.yaml
source_sha256: e6295d26e9f8381a67f7fbd8f876a1dccb6fe24f2849c8a398e28e5315bd7841
context_sha256: 5eb52b40425721ddb3ea01126bb695972b29299ad363333b3c4c626979e187a6
generated_at: 2026-12-24T23:14:35.807157+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.config.yaml

## Purpose
Configures a single-process, local-mode Loki instance for the observability stack. Loki needs explicit schema and storage settings even for local use, so this file sets up filesystem storage, a short retention window, and an in-memory ring for quick log debugging.

## Key elements
- `auth_enabled: false`: disables multi-tenancy and authentication.
- `server`: HTTP API on port `3100` (used by Grafana and Alloy) and internal gRPC on `9096`.
- `common`: single-node setup with `instance_addr` `127.0.0.1`, `path_prefix` `/var/loki`, filesystem storage (`/var/loki/chunks`, `/var/loki/rules`), `replication_factor: 1`, and an `inmemory` ring kvstore.
- `query_range.results_cache`: embedded in-process cache, enabled, 100 MB max.
- `schema_config`: one schema entry from `2020-10-24` using the `tsdb` store, `filesystem` object store, schema `v13`, and index prefix `index_` with a 24h period.
- `ruler.alertmanager_url`: `http://alertmanager:9093`, the target for alerts from Loki rules.
- `limits_config.retention_period`: `168h` (one week).
- `compactor`: working directory `/var/loki/compactor`, `delete_request_store: filesystem`, and `retention_enabled: true`, which enforces the retention period.

## Relationships
- `compose.yaml`: the `/var/loki` paths and ports `3100`/`9096` suggest this file is mounted into the Loki container there. The file itself doesn't show how it is wired.
- `docker/observability/alertmanager.config.template.yaml`: the ruler sends alerts to the `alertmanager` host on port `9093`, which should be the Alertmanager that template configures.
- `docker/observability/loki.app.rules.yaml`: Loki's rules directory is `/var/loki/rules`. The ruler evaluates alerting rules from there, which is presumably where this rules file is placed.

## Notes
- The ruler only forwards to Alertmanager "when used", so it has no effect unless rules are loaded.
- Retention is enforced by the compactor, and both `retention_enabled` and `retention_period` are required for the one-week window to apply.
- The setup is meant for local use only. It has no auth, an in-memory ring, and a single replica.
