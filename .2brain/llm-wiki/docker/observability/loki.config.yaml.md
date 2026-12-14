---
source: docker/observability/loki.config.yaml
source_sha256: e6295d26e9f8381a67f7fbd8f876a1dccb6fe24f2849c8a398e28e5315bd7841
context_sha256: 6463f046aa745363460e592d4fc0ca6658d34726ca48b084968a7482165596e3
generated_at: 2026-12-14T06:53:57.017380+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.config.yaml

## Purpose
Configuration for a single-process, local-development Loki instance. Loki needs explicit schema and storage settings even in local mode, so this file sets up filesystem-backed storage, a small query cache, and one-week retention for quick log debugging.

## Key elements
- **`auth_enabled: false`**: disables multi-tenancy and authentication.
- **`server`**: HTTP API on port `3100`, used by Grafana and Alloy. gRPC on `9096`.
- **`common`**: single-node setup with `instance_addr: 127.0.0.1`, `replication_factor: 1`, and an in-memory ring kvstore, so no distributed ring backend is needed. Data lives under `/var/loki`, with chunks in `/var/loki/chunks` and rules in `/var/loki/rules` (filesystem storage).
- **`query_range.results_cache`**: embedded in-process cache, enabled, max 100 MB.
- **`schema_config`**: one schema entry from `2020-10-24` using the `tsdb` store, `filesystem` object store, schema `v13`, and a 24h index period with prefix `index_`.
- **`ruler.alertmanager_url`**: `http://alertmanager:9093`. Loki alerting rules forward alerts there.
- **`limits_config.retention_period`**: `168h` (7 days).
- **`compactor`**: working directory `/var/loki/compactor`, `delete_request_store: filesystem`, and `retention_enabled: true`, which makes the compactor enforce the retention period.

## Relationships
- **`alertmanager.config.template.yaml`**: the ruler's `alertmanager_url` points at the Alertmanager service on port 9093, which that template presumably configures. This file only names the host and port.
- **`loki.app.rules.yaml`**: holds Loki alerting rules. This file sets the rules directory (`/var/loki/rules`) and the ruler's Alertmanager target, which are the settings those rules depend on. The config doesn't reference the rules file by name.

## Notes
- Retention only takes effect because both `limits_config.retention_period` and `compactor.retention_enabled` are set.
- The Alertmanager hostname `alertmanager` assumes the services share a container network, such as Docker Compose.
- The setup is for local use only: no auth, in-memory ring, and replication factor 1.
