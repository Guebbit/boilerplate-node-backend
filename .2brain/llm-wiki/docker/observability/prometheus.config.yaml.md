---
source: docker/observability/prometheus.config.yaml
source_sha256: ef602f4276f4b4cc14216f3a684a0336c667c4177c1f3431590f7242b7670999
context_sha256: d75a118c0f2301103a7c3ee887b14128993b3da23dcf96d1979c754df21fd938
generated_at: 2026-12-24T23:14:44.664275+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.config.yaml

## Purpose
Prometheus configuration for the dev `observability` profile. It covers the host layer (Prometheus itself and Alertmanager), loads alert rules mounted into the container, and picks up the app's scrape jobs from files that a compose file mounts, when a tier provides them.

## Key elements
- **`global`**: sets `scrape_interval` and `evaluation_interval` to 15s.
- **`rule_files`**: loads `/etc/prometheus/rules/*.yml`.
- **`alerting.alertmanagers`**: sends firing alerts to `alertmanager:9093`.
- **`scrape_config_files`**: includes `/etc/prometheus/scrape.d/*.yml`. A compose file mounts these for the app on core and the shop. If no file is mounted, no app job exists.
- **`scrape_configs`**: two static jobs:
  - `prometheus` scrapes `localhost:9090`.
  - `alertmanager` scrapes `alertmanager:9093`.

## Relationships
- `prometheus.infra-rules.yaml` holds alert rules that read the metrics from the `prometheus` and `alertmanager` jobs here (failed notifications, rule evaluation errors). The file's comments say nothing else would notice either component misbehaving. The rule file is presumably mounted under `/etc/prometheus/rules` so that `rule_files` picks it up. The `.yml` glob suggests this mounting renames it.
- `prometheus.production.config.yaml` is a sibling config. This file's content does not reference it, so how the two differ is not visible here.

## Notes
- The app's scrape jobs are not defined in this file. They arrive only through `scrape_config_files`.
- The rule glob is `*.yml`, but the neighboring rule file is named `*.yaml`. Check that the mount maps the name to a `.yml` path, or the rules won't load.
