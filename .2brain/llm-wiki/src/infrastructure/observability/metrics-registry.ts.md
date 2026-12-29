---
source: src/infrastructure/observability/metrics-registry.ts
source_sha256: d1af9d827f5f0d0b7d2fa76f28b1a42c914444e14b0ff15fb8350fc5bb924ced
context_sha256: 04cc2f3632ecd42e0e1d3f79d93343ea19510fd39800af03bb3d526eac5a0a67
generated_at: 2026-12-29T06:09:50.064961+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-registry.ts

## Purpose
Owns the shared prom-client registry and the process-wide metrics that describe the registry itself rather than any one domain: default Node.js collectors, process uptime, the V8 heap ceiling, and each crontab job's last-success/last-run outcome and stale threshold. It is split from `metrics-http.ts` so that domain modules' `metrics.ts` files register onto the registry without importing an HTTP-named file.

## Key elements
- `metricsRegistry`: prom-client's default global `register`, re-exported under a project name. Every module registers onto it, and `GET /observability/metrics/overview` reads domain counters from it by name.
- `collectDefaultMetrics(...)`: runs at import time and installs the standard runtime collectors, including `nodejs_eventloop_lag_seconds`.
- Process uptime gauge (`process_uptime_seconds`): added because prom-client omits it. It sets `process.uptime()` at scrape time.
- Heap size limit gauge: reports `getHeapStatistics().heap_size_limit`. `used / limit` is a meaningful near-OOM ratio, whereas `used / total` stays near 1 on a healthy process.
- `collectJobGauge(name, gauge, pick)` (internal): resets the gauge, then refills it from `listLeaseSummaries()`, setting one value per job under the `task` label. It skips the query if mongoose is not connected. A failed read logs a warning, and the gauge stays empty.
- Job last-success gauge and job last-run gauge: both are built on `collectJobGauge`. They use `lastSuccessAt` and `lastRunAt` respectively, in epoch seconds.
- `DEFAULT_STALE_AFTER_SECONDS` (172,800, i.e. two daily runs): the fallback stale threshold for jobs that declare no `staleAfter`.
- `setJobStaleThresholds(jobs)`: publishes each job's stale threshold on the stale-after gauge, labelled by `task`. `'none'` becomes `Infinity`, and a missing value becomes the default. The caller passes the job list in, so infrastructure imports no kernel type.
- `getPrometheusMetrics()`: returns `metricsRegistry.metrics()`, the text body for `/metrics`. It runs every `collect()` hook.

## Relationships
- `metric-config.ts` provides `gaugeConfig(...)`, which builds each gauge's name and help from `infrastructureMetricData` (imported from `metrics.generated`).
- `persistence/lease.ts` provides `listLeaseSummaries` and `LeaseSummary`, the source for the job gauges.
- `adapters/logger.ts` supplies the logger used to warn when a gauge read fails.
- The sibling files `metrics-http.ts`, `metrics-cache.ts`, `metrics-database.ts`, `metrics-outbox.ts`, `metrics-process.ts`, `metrics-queue.ts`, `metrics-rate-limit.ts` and `security-events.ts`, along with `persistence/command-metrics.ts` and `modules/account/metrics.ts`, are in its graph neighborhood. The file's own comments say module `metrics.ts` files register onto `metricsRegistry`. This file does not show which of these neighbors import it.
- `app/process-boot.ts` and `scripts/tool.ts` are also graph neighbors. Nothing in this file shows how they use it. By its design, the app tier is where the job list for `setJobStaleThresholds` would come from.

## Notes
- All gauges register as import side effects. Importing the file installs the default collectors and gauges.
- The job gauges use the label `task`, not `job`, because a scrape-added `job="api"` would clash and be renamed `exported_job`.
- Job gauges leave a job unset when it has no value, rather than using `0`. Epoch 0 would trigger a staleness alert on a fresh deployment's first scrape.
- `collectJobGauge` does I/O at scrape time because the data comes from the cron container, a different process. It avoids mongoose buffering so a scrape stays fast when Mongo is down.
- `DEFAULT_STALE_AFTER_SECONDS` must be kept in sync with the `ScheduledJobStale` fallback in `prometheus.alert-rules.root.yaml`.
- The uptime and heap gauges set their values in a non-arrow `collect()` so that `this` is the gauge.
- The gauge variables are underscore-prefixed and unused. Constructing a gauge registers it, and that side effect is what matters.
