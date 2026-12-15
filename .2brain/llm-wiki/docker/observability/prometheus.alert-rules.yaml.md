---
source: docker/observability/prometheus.alert-rules.yaml
source_sha256: 31e205420dfc82ebe96b033715acd0df0642597b572c3b028d1e35948157088c
context_sha256: 2de7c166ef0a76d96efbf5e9375f5a5760a7ed0eb7cf2ccadd4d94d186a1d991
generated_at: 2026-12-14T09:41:57.910284+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.alert-rules.yaml

## Purpose
Prometheus alert rules for the local API stack. The file is generated (`npm run regenerate`) from `prometheus.alert-rules.root.yaml` plus every module's alert definitions, so it must not be edited by hand. It turns dashboards into actionable SRE thresholds covering availability, errors, latency, load, memory, queues, the outbox and scheduled jobs.

## Key elements
All alerts shown are in the `api.rules` group.

**Availability**
- `ApiDown` (critical): `up{job="api"} == 0` for 1m.
- `WorkerDown` (critical): the queue worker's metrics target is unreachable for 1m.
- `HeldJobsStuck` (critical): `max by (channel)` of `queue_held_jobs_oldest_age_seconds` above 900s. It catches a worker that answers scrapes but drains nothing.
- `ApiRestarting` (critical): more than 2 changes of `process_start_time_seconds` in 15m. It detects a crash loop that `ApiDown` can't, because the app restarts faster than that alert's 1m wait.
- `DependencyUnavailable`: one alert name with two rules, based on `dependency_up`.
  - Database is critical after 1m.
  - Cache or queue is a warning after 5m.

**Traffic and resources**
- `HighErrorRate` (warning): 5xx share of requests above 5% for 5m. It counts 5xx only, not 4xx.
- `HighP95Latency` (warning): p95 of `http_request_duration_seconds_bucket` above 2s for 5m.
- `HighInFlightRequests` (warning): `http_requests_in_flight > 100` for 2m.
- `HighHeapUsage` (warning): `nodejs_heap_size_used_bytes / nodejs_heap_size_limit_bytes > 0.90` for 5m.

**Queues and outbox**
- `QueueJobsParked` (warning): `queue_jobs_dead_lettered_total` increased in 15m.
- `OutboxEventsDead` (warning): `outbox_events_dead_total` increased in 15m.

**Scheduled jobs**
- `ScheduledJobStale` (warning): `time() - job_last_success_timestamp_seconds` exceeds the job's `job_stale_after_seconds`. This rule covers jobs whose threshold is a day or more.
- `ScheduledJobNeverSucceeded` (warning): a job has `job_last_run_timestamp_seconds` but no success series, for 1h.
- A further rule, `FrequentSweepStale`, is referenced in the comments for jobs whose `staleAfter` is under a day. Its definition is outside the visible portion of the file.

## Relationships
- `prometheus.alert-rules.root.yaml` is a source of this generated file, together with each module's alert definitions. Edit those and regenerate.
- `prometheus.alert-rules.test.yaml` is the related rule-test file in the same set.
- `prometheus.config.yaml` is the Prometheus configuration alongside it. The `job="api"` and `job="worker"` selectors in the rules refer to scrape jobs.

## Notes
- `for: 0m` is used for crash-loop, dead-letter and outbox alerts, where any occurrence is the signal.
- `HighHeapUsage` divides by the V8 limit rather than the committed heap total. The total sits near 0.97 on a healthy idle process, which made the alert fire permanently.
- `ScheduledJobStale` falls back to 172800s (the code's `DEFAULT_STALE_AFTER_SECONDS`) when no threshold series exists. Change the two together. A `none` threshold is `+Inf` and never fires.
- `ApiRestarting` assumes each app copy is scraped as its own target, not through a balancer.
- Comments say Alertmanager inhibit rules mute the alerts that are consequences of the database `DependencyUnavailable` alert.
