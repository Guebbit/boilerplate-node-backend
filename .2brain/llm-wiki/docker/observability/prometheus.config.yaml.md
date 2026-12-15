---
source: docker/observability/prometheus.config.yaml
source_sha256: ef602f4276f4b4cc14216f3a684a0336c667c4177c1f3431590f7242b7670999
context_sha256: 58659ca4377dc1186f8ab83303609cc0b059413f2e716d2b3b4506de45d53c39
generated_at: 2026-12-14T09:42:23.887741+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.config.yaml

## Purpose

Base Prometheus configuration for the dev `observability` profile. It covers the host layer (Prometheus itself and Alertmanager), loads alert rules mounted under `/etc/prometheus/rules`, and pulls in the app's scrape jobs from a separately mounted file when one exists.

## Key elements

- **`global`**: `scrape_interval` and `evaluation_interval` are both `15s`.
- **`rule_files`**: loads `/etc/prometheus/rules/*.yml`.
- **`alerting`**: sends firing alerts to `alertmanager:9093` (static target).
- **`scrape_config_files`**: includes `/etc/prometheus/scrape.d/*.yml`. A compose file mounts the app's scrape jobs there (on core and the shop). If no file is mounted, there are no app jobs.
- **`scrape_configs`**: two static jobs:
  - `prometheus` scrapes `localhost:9090`.
  - `alertmanager` scrapes `alertmanager:9093`.

## Relationships

- **`prometheus.infra-rules.yaml`**: its rules read the metrics from the `prometheus` and `alertmanager` jobs defined here (failed notifications, rule evaluation errors).
- **`prometheus.alert-rules.yaml`**: a rules file, which is presumably mounted under `/etc/prometheus/rules` and matched by the `rule_files` glob.
- **`prometheus.app-scrape.yaml`**: the app's scrape jobs, which are presumably picked up by the `scrape_config_files` glob.

## Notes

- The globs match `*.yml`, but the neighboring files are named `*.yaml`. Whether they are mounted under a `.yml` name depends on the compose files, which are not shown here.
- The self-monitoring jobs exist because nothing else would notice Prometheus or Alertmanager misbehaving.
