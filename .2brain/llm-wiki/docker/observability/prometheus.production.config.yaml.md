---
source: docker/observability/prometheus.production.config.yaml
source_sha256: 2093c7ae446cb50c3106deae1933ad65cc8c8298f097f9e3444c9f4764f30e16
context_sha256: da4f5bbb26a94fd220ff07d929e020246fc0b61c9541fdf0ac6b9f05976df485
generated_at: 2026-12-14T06:54:36.984323+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.production.config.yaml

## Purpose
Prometheus configuration for the production `monitoring` profile. It covers the host layer (node_exporter, Prometheus itself, Alertmanager) and loads the alert rules mounted under `/etc/prometheus/rules`. It is separate from the dev config because dev has no node_exporter to scrape.

## Key elements
- **`global`**: `scrape_interval` and `evaluation_interval` are both 15s.
- **`rule_files`**: loads `/etc/prometheus/rules/*.yml`. `compose.production.yaml` mounts these files.
- **`alerting.alertmanagers`**: sends alerts to `alertmanager:9093`.
- **`scrape_config_files`**: loads extra scrape jobs from `/etc/prometheus/scrape.d/*.yml`. A compose file mounts these for the app, on core and the shop. If no file is mounted there, no job is added.
- **`scrape_configs`**: three static jobs:
  - `node`: `node-exporter:9100`, the host's disk. The comment says it is filesystem only.
  - `prometheus`: `localhost:9090`.
  - `alertmanager`: `alertmanager:9093`.

## Relationships
- **`prometheus.infra-rules.yaml`**: the comments in this file say that file's alert rules read metrics from the `prometheus` and `alertmanager` jobs, such as failed notifications and rule evaluation errors. Without those two jobs, nothing would notice either service misbehaving.
- **`docs/operate/add-monitoring-from-core.md`**: a related operations doc in the dependency graph. Its content isn't visible here.

## Notes
- Application scrape jobs are not defined in this file. They arrive only through the extra scrape config files directory.
- The rule glob is `*.yml`, so rule files with a `.yaml` extension would not match.
