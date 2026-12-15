---
source: docker/observability/prometheus.app-scrape.production.yaml
source_sha256: 16eb916a2e6c778f74113fad22db7d34dcd8db6f87c4f7e20d1fc89c348fa0ea
context_sha256: 75c269d34ca942690c4fc9dd731aef1106ea774d74a51cc7e420ca48c6730a6e
generated_at: 2026-12-14T09:42:02.797319+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.app-scrape.production.yaml

## Purpose

Defines the application's Prometheus scrape jobs for the production `monitoring` profile. It is loaded through `scrape_config_files` from `prometheus.production.config.yaml`. It covers two targets, the API and the queue worker, both authenticated with the `metrics_token` secret.

## Key elements

- **`api` job**: scrapes `/observability/metrics` on `app:3000`. The `__address__` label is rewritten to `instance: api`, so alerts and dashboards don't carry a container address.
- **`worker` job**: scrapes the same path with the same bearer token. It has two static targets under one job: `worker:3010` (`instance: worker`) and `worker-heavy:3010` (`instance: worker-heavy`).
- **Bearer auth**: both jobs use `credentials_file: /run/secrets/metrics_token`.

## Relationships

- `prometheus.production.config.yaml` pulls this file in via `scrape_config_files`. The jobs here are added to that config's scrape set.
- The `metrics_token` compose secret is the same file the app reads its `NODE_METRICS_TOKEN` from.
- The alerts `QueueJobsParked`, `WebhookDeliveriesFailingEverywhere` and `WorkerDown` depend on the `worker` job. The comments say the first two would never fire without it, because `queue_jobs_dead_lettered_total` and `webhook_delivery_attempts_total` move only in the worker.

## Notes

- Ports are literals. Prometheus does no variable substitution, so `3000` must be kept equal to `NODE_PORT`. `3010` is the worker port (`NODE_WORKER_PORT`), also a literal.
- The production service is named `app`, which is why the target is `app:3000`.
- Prometheus re-reads the token file on every scrape, so rotating the token needs no Prometheus restart.
- The worker roles share one job, and `QueueJobsParked` and `WorkerDown` cover either role.
