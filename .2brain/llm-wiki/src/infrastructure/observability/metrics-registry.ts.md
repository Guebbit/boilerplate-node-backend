---
source: src/infrastructure/observability/metrics-registry.ts
source_sha256: d1af9d827f5f0d0b7d2fa76f28b1a42c914444e14b0ff15fb8350fc5bb924ced
context_sha256: 936c8b16b04bc81e6727b3f5c0cf23c3ef4250fe5709f9ce83ac4045b7ec5be4
generated_at: 2026-12-14T10:50:37.159362+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-registry.ts

## Purpose
Owns the shared prom-client registry and the process-wide metrics that describe the process itself rather than any one domain: default runtime collectors, uptime, V8 heap ceiling, and each crontab job's last-run/last-success time and stale threshold. It was split out of `metrics-http.ts` so domain `metrics.ts` files don't have to import a registry from an HTTP-named file.

## Key elements
- `metricsRegistry` — alias of prom-client's global `register`. Every module registers its metrics here, and `GET /observability/metrics/overview` reads domain counters from it by name.
- `collectDefaultMetrics(...)` — called at import time, installing the standard runtime collectors (CPU, memory, event loop lag, GC).
- `_processUptimeGauge` — `process_uptime_seconds`, set from `process.uptime()` at scrape time.
- `_heapSizeLimitGauge` — V8's `heap_size_limit` in bytes. It is the fixed ceiling, so `used / limit` is a meaningful OOM-proximity ratio, unlike `used / total`.
- `collectJobGauge(name, gauge, pick)` — internal helper that resets a `task`-labelled gauge, then refills it from `listLeaseSummaries()` using the date `pick` selects (epoch seconds).
- `_jobLastSuccessGauge` / `_jobLastRunGauge` — per-job last-success and last-run timestamps, both built on `collectJobGauge`.
- `DEFAULT_STALE_AFTER_SECONDS` — `172_800` (two daily runs), the threshold for jobs that declare no `staleAfter`.
- `jobStaleAfterGauge` and `setJobStaleThresholds(jobs)` — publish each job's stale threshold (`'none'` becomes `Infinity`), with the default applied when `staleAfter` is omitted.
- `getPrometheusMetrics()` — returns the registry's text-format output (the `/metrics` body). Rendering runs every `collect()` hook.

## Relationships
- `src/infrastructure/observability/metric-config.ts` supplies `gaugeConfig(...)`, which, together with the `infrastructureMetricData` definitions, gives each gauge its name and help text.
- `src/infrastructure/persistence/lease.ts` provides `listLeaseSummaries` and the `LeaseSummary` type, which feed the job gauges.
- `src/infrastructure/adapters/logger.ts` logs a warning when a job-gauge read fails.
- `src/app/process-boot.ts` is the app-tier caller expected to pass the job list to `setJobStaleThresholds`. The job list lives in the app tier so that `infrastructure` imports no kernel type. This is inferred from the doc comment, not shown in the file.
- The sibling `metrics-*.ts` files, `security-events.ts`, `src/infrastructure/persistence/command-metrics.ts` and `src/modules/account/metrics.ts` are the domain modules that register their own metrics on `metricsRegistry`. Likewise, tests such as `src/modules/account/tests/unit/two-factor.test.ts` can read from it.

## Notes
- The job gauges do I/O in `collect()` because the cron container, not this process, records the data.
- `collectJobGauge` skips the query when Mongoose isn't connected. This keeps scrapes fast instead of waiting out the driver's buffering timeout.
- It also resets the gauge on every scrape and leaves jobs without a date unset rather than `0`, so a fresh deployment doesn't trigger a staleness alert at the Unix epoch.
- Read failures are logged, and the gauge stays empty so the scrape still answers.
- The label is `task`, not `job`. Prometheus adds `job="api"` itself, and a clash would be renamed `exported_job`.
- `DEFAULT_STALE_AFTER_SECONDS` must be kept in sync with the `ScheduledJobStale` fallback in `prometheus.alert-rules.root.yaml`.
- The gauges are assigned to underscore-prefixed constants only for lint. Registration is the side effect.
- Importing this module has side effects: it starts default collection and registers the gauges.
