---
source: docker/observability/prometheus.alert-rules.root.yaml
source_sha256: 07195cc5d742a462cef38e09362ac886ef287d554e8549f63249c08dea7276cb
context_sha256: 9e8b0ec2c1a6e7b1ae905a6b090f7c3530a570dbd5e292b5b9a937d23f8f738c
generated_at: 2026-12-14T09:41:14.059465+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.alert-rules.root.yaml

## Purpose
Prometheus alert rules for the local API stack. Dashboards are visual, so this file defines the actionable SRE thresholds: starter coverage for availability, errors, latency, load, memory, queues, the outbox, and scheduled jobs. All rules are in a single group, `api.rules`.

## Key elements
- **ApiDown / WorkerDown** (critical, 1m): `up{job="api"}` / `up{job="worker"}` equals 0. A dead worker is otherwise invisible, because the API keeps answering.
- **HeldJobsStuck** (critical): `max by (channel) (queue_held_jobs_oldest_age_seconds) > 900`. Detects a worker that answers scrapes but isn't draining jobs held in the database. `WorkerDown` cannot see this.
- **ApiRestarting** (critical, `for: 0m`): more than 2 changes of `process_start_time_seconds` in 15m. Catches crash loops that restart faster than `ApiDown`'s 1m wait.
- **DependencyUnavailable** (two rules, one name): `dependency_up == 0`. The database is critical after 1m. Cache and queue are warning after 5m.
- **HighErrorRate**: 5xx ratio above 5% over 5m. Only 5xx is counted, so client 4xx errors don't trigger it.
- **HighP95Latency**: `histogram_quantile(0.95, …)` above 2s for 5m.
- **HighInFlightRequests**: `http_requests_in_flight > 100` for 2m.
- **HighHeapUsage**: `nodejs_heap_size_used_bytes / nodejs_heap_size_limit_bytes > 0.90` for 5m.
- **QueueJobsParked**: `increase(queue_jobs_dead_lettered_total[15m]) > 0`.
- **OutboxEventsDead**: `increase(outbox_events_dead_total[15m]) > 0`.
- **ScheduledJobStale**: `time() - job_last_success_timestamp_seconds` exceeds the job's `job_stale_after_seconds`. It covers jobs whose threshold is a day or more.
- **ScheduledJobNeverSucceeded**: `job_last_run_timestamp_seconds unless on (task) job_last_success_timestamp_seconds`, held for 1h. It covers jobs that have run but never succeeded.
- **Frequent-sweep stale rule** (`FrequentSweepStale`, referenced in comments): handles jobs with `staleAfter` under a day. The visible content is cut off before its definition.

Everything except the critical alerts above has `severity: warning`.

## Relationships
- `prometheus.alert-rules.yaml` and `prometheus.alert-rules.test.root.yaml` are its graph neighbors. They are presumably the non-"root" rules variant and the unit tests for this file. Their contents are not visible here.
- `prometheus.app-scrape.yaml` is a related neighbor. The rules depend on the `job="api"` and `job="worker"` labels and on the app and worker metrics being scraped.
- The metrics the rules query are exported by the app and worker processes (see the comments in the file for where they are registered).

## Notes
- `ScheduledJobStale` falls back to 172800s (the code's `DEFAULT_STALE_AFTER_SECONDS`) when a job has no threshold series. The two values must be changed together. A threshold of `none` is `+Inf`, so that job never fires.
- `ApiRestarting` assumes each app copy is scraped as its own target. Through a balancer, `process_start_time_seconds` jumps between copies and the rule misfires.
- `HighHeapUsage` deliberately uses the V8 limit rather than total heap size. The total sits near 0.97 on a healthy idle process and would fire permanently.
- The parked-queue and dead-outbox alerts use `for: 0m`, so any increase fires immediately. A rate above zero is the signal.
- Several alerts are designed to be disjoint to avoid duplicate pages, for example 5xx-only error rate and `ApiDown` muting `ApiRestarting`.
- The database `DependencyUnavailable` alert is meant to mute the alerts that are its consequence, via Alertmanager inhibit rules configured outside this file.
