---
source: docker/observability/prometheus.production.config.yaml
source_sha256: 2093c7ae446cb50c3106deae1933ad65cc8c8298f097f9e3444c9f4764f30e16
context_sha256: 1803ff8643659de533bdd2de60038a26277941a8c1b99f77eb8285807ef91850
generated_at: 2026-12-14T09:42:58.276406+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.production.config.yaml

## Purpose
Prometheus configuration for the production `monitoring` profile. It covers the host layer (node_exporter, Prometheus itself, Alertmanager) and loads the alert rules mounted under `/etc/prometheus/rules`. It is a separate file from the dev config because dev has no node_exporter to scrape.

## Key elements
- **`global`**: `scrape_interval` and `evaluation_interval` are both 15s.
- **`rule_files`**: loads `/etc/prometheus/rules/*.yml`.
- **`alerting`**: sends alerts to the static Alertmanager target `alertmanager:9093`.
- **`scrape_config_files`**: includes `/etc/prometheus/scrape.d/*.yml`, extra scrape jobs that a compose file mounts (the app's, on core and the shop). If no file is mounted there, no extra jobs are added.
- **`scrape_configs`** (three static jobs):
  - `node`: `node-exporter:9100`, for the host's disk. Filesystem only.
  - `prometheus`: `localhost:9090`, scraping itself.
  - `alertmanager`: `alertmanager:9093`.

## Relationships
- `prometheus.app-scrape.production.yaml` is the kind of app scrape-job file that `scrape_config_files` is meant to pick up. This file does not reference it by name. It depends on a compose file mounting it into the scrape directory.

## Notes
- The `prometheus` and `alertmanager` self-scrape jobs exist because nothing else would notice either one misbehaving.
- Application metrics are deliberately kept out of this file and supplied through the `scrape_config_files` mechanism.
