---
source: tests/cross-cutting/worker-scrape.test.ts
source_sha256: 9b909b45adc1b38c6241f89e644d4af3ce5c2e20ba6362b236dfc3e4489af5de
context_sha256: 26151cfbc8d27208abd6609426a8b952e6472bac912388ecd8d3430ae1283da9
generated_at: 2026-12-14T13:04:01.996253+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/worker-scrape.test.ts

## Purpose
A cross-cutting test that guards the observability config for the worker process. Two alert counters (`queue_jobs_dead_lettered_total`, `webhook_delivery_attempts_total`) only move in the worker, so if Prometheus doesn't scrape it, or scrapes the wrong port, the `QueueJobsParked` and `WebhookDeliveriesFailingEverywhere` alerts go silent without any signal. The test checks that the scrape configs and the alert rules stay consistent with the worker port.

## Key elements
- `PrometheusConfig` / `AlertRules`: interfaces covering only the YAML fields the test reads (scrape jobs, and alert `expr`/`for`/`severity`).
- `text(relative)`: reads a repo-relative file as UTF-8, resolved against `REPO_ROOT`.
- `jobOf(file, job)`: parses a Prometheus config with `yaml` and returns the scrape job with that name.
- `workerPort`: `String(serverConfig().NODE_WORKER_PORT)`, the single source of truth for the port.
- `describe.each` over `docker/observability/prometheus.app-scrape.yaml` and `prometheus.app-scrape.production.yaml`, with two tests:
  - The `worker` job targets exactly `worker:<port>`. Its `metrics_path` and `authorization` equal the `api` job's, and the api job must define both.
  - The same `worker` job's second static config targets `worker-heavy:<port>`, so one job covers both workers.
- `describe('WorkerDown')`: in `prometheus.alert-rules.yaml`, `WorkerDown` must have `expr` `up{job="worker"} == 0`. Its `for` and `labels.severity` must match `ApiDown`'s.

## Relationships
- `src/infrastructure/runtime/config.ts`: supplies `serverConfig()`, whose `NODE_WORKER_PORT` is the expected port in the scrape targets.
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`), used to locate the YAML files.

## Notes
- The tests read the real YAML files from `docker/observability/`. They don't mock anything.
- Target order matters: the index `[0]` entry must be `worker` and the index `[1]` entry must be `worker-heavy`.
- Both the dev and production scrape configs are checked.
