---
source: docker/observability/prometheus.production.config.yaml
source_sha256: 2093c7ae446cb50c3106deae1933ad65cc8c8298f097f9e3444c9f4764f30e16
context_sha256: 24bfe9bcabef6af8d892700f994f9a3c4f02d535cedb1ce36d0bc441ca37255c
generated_at: 2026-12-24T23:15:18.129457+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.production.config.yaml

## Purpose
Prometheus configuration for the production `monitoring` profile. It covers the host layer (node_exporter, Prometheus itself, Alertmanager) and loads the alert rules mounted under `/etc/prometheus/rules`. It is a separate file from the dev config because dev has no node_exporter to scrape.

## Key elements
- **`global`**: sets `scrape_interval` and `evaluation_interval` to 15s.
- **`rule_files`**: loads `/etc/prometheus/rules/*.yml`. The comment says `compose.production.yaml` mounts these files.
- **`alerting`**: sends alerts to Alertmanager at `alertmanager:9093`.
- **`scrape_config_files`**: includes `/etc/prometheus/scrape.d/*.yml`. These are extra scrape jobs that a compose file mounts, such as the app's jobs on core and the shop. If no file is mounted there, no job is added.
- **`scrape_configs`**:
  - `node`: scrapes `node-exporter:9100`. The comment says it covers host disk and filesystem metrics only.
  - `prometheus`: scrapes `localhost:9090`.
  - `alertmanager`: scrapes `alertmanager:9093`.

## Relationships
- **`prometheus.infra-rules.yaml`**: the alert rules in this file read the metrics from the `prometheus` and `alertmanager` jobs, such as failed notifications and rule evaluation errors. The comments say nothing else would notice either component misbehaving.
- **`prometheus.config.yaml`**: the dev counterpart. This production file exists because the dev one has no node_exporter.

## Notes
- Rule files are matched by the `*.yml` glob, while the neighbor file is named `.yaml`. Check that the mounted filename ends in `.yml` so it is picked up.
- The `scrape.d` jobs are not defined here. They come from files mounted by other compose files.
- Per the comments, the rule files and node-exporter are mounted by `compose.production.yaml`.
