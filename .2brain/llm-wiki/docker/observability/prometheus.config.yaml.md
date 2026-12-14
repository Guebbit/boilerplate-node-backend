---
source: docker/observability/prometheus.config.yaml
source_sha256: ef602f4276f4b4cc14216f3a684a0336c667c4177c1f3431590f7242b7670999
context_sha256: 0f678931296ac3f1ef33dbbf7a9e1e8d32e49162d2fd2396ad7258116130a301
generated_at: 2026-12-14T06:54:07.036973+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.config.yaml

## Purpose
Prometheus configuration for the dev `observability` compose profile. It defines the host layer (Prometheus itself and Alertmanager), loads alert rules mounted under `/etc/prometheus/rules`, and pulls in app scrape jobs from files mounted under `/etc/prometheus/scrape.d`.

## Key elements
- `global`: `scrape_interval` and `evaluation_interval`, both 15s.
- `rule_files`: loads `/etc/prometheus/rules/*.yml`.
- `alerting.alertmanagers`: sends firing alerts to `alertmanager:9093` (static target).
- `scrape_config_files`: globs `/etc/prometheus/scrape.d/*.yml` for extra scrape jobs. If no file is mounted there, no extra jobs exist.
- `scrape_configs`:
  - `prometheus`: scrapes `localhost:9090`.
  - `alertmanager`: scrapes `alertmanager:9093`.

## Relationships
- `compose.yaml`: the compose file mounts this config's inputs (rule files and scrape-job files) into the container paths it reads. The comments say the app's jobs come from compose files on the core tier and the shop tier.
- `docker/observability/alertmanager.config.template.yaml`: this is Alertmanager's own configuration. This file points Prometheus at `alertmanager:9093` for alert delivery and scrapes it as a target.

## Notes
- The two self-scrape jobs exist so the infra alert rules (referenced in the comments as `alerting.rules` in `prometheus.infra-rules.yaml`) can see failed notifications and rule-evaluation errors. The comments say nothing else would notice if either service misbehaved.
- The app's scrape jobs are intentionally absent here. They only arrive through `scrape.d`, and only on tiers that provide them.
- The `/etc/prometheus/...` paths are container paths. They only resolve if the mounts are provided by compose.
