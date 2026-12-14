---
source: src/infrastructure/observability/metrics-registry.ts
source_sha256: d1af9d827f5f0d0b7d2fa76f28b1a42c914444e14b0ff15fb8350fc5bb924ced
context_sha256: faf2e05d125e9c54cb4a42c2a0f54e5122256b4d7c1129fc9afb53c172b63d3e
generated_at: 2026-12-14T07:59:17.406350+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-registry.ts

## Purpose
Owns the shared prom-client registry and the process-wide metrics that describe the process itself rather than any one domain: default runtime collectors, uptime, V8 heap ceiling, and the last-run/last-success outcome of each crontab job. It is split out of `metrics-http.ts` so that modules' `metrics.ts` files register onto the registry from a neutrally named file.

## Key elements
- `metricsRegistry`: prom-client's default global `register`, re-exported under a project name. Every module registers its metrics on it. `GET /observability/metrics/overview` also reads domain counters from it by name.
- `collectDefaultMetrics(...)`: called at import time to install the standard runtime collectors, including `nodejs_eventloop_lag_seconds`.
- `_processUptimeGauge`: gauge that sets `process.uptime()` at scrape time, because prom-client does not ship `process_uptime_seconds`.
- `_heapSizeLimitGauge`: gauge reporting V8's `heap_size_limit`. `used / limit` is a meaningful "near OOM" ratio, whereas `used / total` always sits near 1.
- `collectJobGauge(name, gauge, pick)`: internal helper that resets a per-job gauge and refills it from `listLeaseSummaries()` at scrape time, labelled by `task`. It skips the query when mongoose is not connected, leaves jobs with no value unset, and logs a warning on read failure instead of failing the scrape.
- `_jobLastSuccessGauge` and `_jobLastRunGauge`: gauges for each cron job's last success and last run time (epoch seconds), built on `collectJobGauge` using `lastSuccessAt` and `lastRunAt`.
- `DEFAULT_STALE_AFTER_SECONDS`: exported constant, 172,800 (two daily runs). It is the fallback stale threshold for jobs that declare no `staleAfter`.
- `setJobStaleThresholds(jobs)`: publishes each job's `staleAfter` to the `jobStaleAfterGauge`, using `Infinity` for `'none'`. The caller passes the job list in, so infrastructure imports no kernel type.
- `getPrometheusMetrics()`: returns `metricsRegistry.metrics()`, the Prometheus text body for `/metrics`. This runs every `collect()` hook.

## Relationships
- `src/infrastructure/observability/metric-config.ts` supplies `gaugeConfig(...)`, which together with the `infrastructureMetricData` definitions determines each gauge's name and help text.
- `src/infrastructure/persistence/lease.ts` provides `listLeaseSummaries` and the `LeaseSummary` type. The job gauges read these lease rows at scrape time.
- `src/infrastructure/adapters/logger.ts` is used to warn when a job gauge read fails.
- Domain metric files in this neighborhood (such as `src/infrastructure/observability/metrics-http.ts`, `src/infrastructure/observability/metrics-cache.ts`, `src/infrastructure/observability/metrics-queue.ts`, and `src/modules/notes/metrics.ts`) are the kind of per-module `metrics.ts` the shared registry exists for. The registry file itself does not import them.
- `src/app/process-boot.ts` and its unit test are graph neighbors. This file does not show how they interact, though `setJobStaleThresholds` takes a job list from the app tier.

## Notes
- Job gauges use the label `task`, not `job`, because the scrape adds `job="api"` and a clash would become `exported_job`, which no alert rule would match.
- Job gauges are left unset rather than `0` when a job has no value. A `0` (the Unix epoch) would trigger staleness alerts on a fresh deployment's first scrape.
- A job that has only ever failed has a run series but no success series. The last-run gauge is what lets `ScheduledJobNeverSucceeded` detect that case.
- `DEFAULT_STALE_AFTER_SECONDS` must be changed together with the matching fallback in the root Prometheus alert-rules file referenced in the source comment.
- The gauge variables are underscore-prefixed and unused. Constructing a `Gauge` registers it, and the prefix only satisfies lint rules.
- Importing the module has side effects: it installs the default collectors and registers all of the gauges.
