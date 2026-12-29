---
source: src/infrastructure/observability/metrics-registry.ts
source_sha256: d1af9d827f5f0d0b7d2fa76f28b1a42c914444e14b0ff15fb8350fc5bb924ced
context_sha256: bc130192027c55cbd0d5f4ea2d242b6c38b8c0a450a8d68434139fb19e10e50a
generated_at: 2026-12-29T05:21:18.003215+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-registry.ts

## Purpose
Owns the shared prom-client registry and the process-wide metrics that describe the registry itself rather than any one domain. These are the default Node.js/process collectors, uptime, the V8 heap ceiling, and each crontab job's last-run, last-success and stale-threshold values. It was split out of `metrics-http.ts` so that each module's `metrics.ts` registers onto the registry without importing a file named for HTTP.

## Key elements
- `metricsRegistry`: prom-client's default global `register`, re-exported under a project name. This is the collection `/metrics` serializes. `GET /observability/metrics/overview` also reads domain counters by name from it.
- `collectDefaultMetrics(...)`: runs at import time and installs the Node.js runtime collectors, including `nodejs_eventloop_lag_seconds`.
- `_processUptimeGauge`: reports `process.uptime()` at scrape time, because prom-client omits `process_uptime_seconds`.
- `_heapSizeLimitGauge`: reports V8's `heap_size_limit`. Unlike `used/total`, `used/limit` meaningfully indicates how close the process is to OOM.
- `collectJobGauge(name, gauge, pick)`: a helper that resets a per-job gauge, then refills it from `listLeaseSummaries()`. It labels each value with `task`, takes the chosen date, and sets it in epoch seconds.
- `_jobLastSuccessGauge` and `_jobLastRunGauge`: the last-success and last-run timestamps per crontab job, built on `collectJobGauge`.
- `DEFAULT_STALE_AFTER_SECONDS` (172,800, two daily runs): the fallback stale threshold for a job with no `staleAfter`.
- `jobStaleAfterGauge` and `setJobStaleThresholds(jobs)`: publish each job's stale threshold. The caller passes the job list in, so `infrastructure` imports no kernel type. `'none'` is published as `Infinity`.
- `getPrometheusMetrics()`: returns `metricsRegistry.metrics()`, which runs every `collect()` hook and renders Prometheus text. It is the body of the `/metrics` endpoint.

## Relationships
- **`metric-config.ts` and `metrics.generated`**: every gauge here is built from `gaugeConfig(infrastructureMetricData.*)`.
- **`persistence/lease.ts`**: `listLeaseSummaries` and the `LeaseSummary` type supply the job timestamps.
- **`adapters/logger.ts`**: `collectJobGauge` logs a warning when the lease read fails.
- **Sibling `metrics-*.ts` files and `modules/notes/metrics.ts`**: they register their own metrics onto `metricsRegistry`. This file does not import them.
- **`scripts/tool.ts` and `src/app/process-boot.ts`**: they are graph neighbors. Their exact use of this file is not visible here. The comment on `setJobStaleThresholds` says the app tier supplies the job list.

## Notes
- The side effects (`collectDefaultMetrics` and the gauge constructors) run on first import. The underscore-prefixed gauge variables exist only so lint passes. The constructor registers each gauge.
- The job gauges do I/O in `collect()`, because the job outcome is recorded by the cron container's process and not this one. They call `reset()` first, so a job whose lease row was deleted stops being reported. A job with no date is left unset rather than set to `0`, so a fresh deployment does not trigger a staleness alert.
- If Mongo is not connected, the lease query is skipped, so a scrape answers fast and does not wait on mongoose buffering. A failed read is logged and the gauge stays empty.
- The label is `task`, not `job`. The scrape adds its own `job="api"`, and a clash would become `exported_job`, which no rule would match.
- `DEFAULT_STALE_AFTER_SECONDS` must be changed together with the `ScheduledJobStale` fallback in `prometheus.alert-rules.root.yaml`.
