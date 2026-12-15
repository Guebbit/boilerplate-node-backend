---
source: docker/observability/prometheus.alert-rules.test.root.yaml
generated_at: 2026-12-14T09:41:29.513493+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.alert-rules.test.root.yaml

## Purpose
A `promtool test rules` unit-test file for the Prometheus alert rules. It gives each alert one firing case, plus quiet (no-alert) cases for rules whose expressions are easy to get wrong. Its header says it is run by the `alert-rules` job in the CI workflow `ci.yml`.

## Key elements
- **Setup:** `rule_files` points at `prometheus.alert-rules.yaml`, with `evaluation_interval: 1m`. Each test case sets its own `interval` (`1m`, or `1d` for the stale-job case).
- **`ApiDown` / `WorkerDown`:** `up{job=...}` held at 0 fires a critical alert. Held at 1, nothing fires.
- **`HeldJobsStuck`:** the oldest-age series grows past 15 minutes for channel `worker.email.urgent`. No alert at 5m, a critical alert at 20m. Series from both `api` and `worker` jobs are supplied, and the alert's labels carry only `severity` and `channel`.
- **`ApiRestarting`:** a `process_start_time_seconds` series that steps several times fires critical. A single restart (a deploy) stays quiet.
- **`DependencyUnavailable`:** the `database` dependency fires critical and `queue` fires warning, each with its own annotations. Quiet cases are all dependencies up, or a blip shorter than the `for` duration.
- **`HighErrorRate`:** 500 and 502 across different routes fire a warning. A flood of 404, 401 and 429 responses with only a trickle of 500s stays quiet.
- **`ScheduledJobNeverSucceeded`:** a run-timestamp series with no success series fires at 90m. It is quiet at 30m (the grace hour) and quiet when a success series exists.
- **`ScheduledJobStale`:** a success timestamp of 0 evaluated at 31d fires a warning. It is labelled by the `task` label (`reap:quarantine`).
- **`HighP95Latency`:** the slow case has two routes with all observations in the `le="5"` bucket, and it fires. The fast case has all observations in `le="0.1"`, and it stays quiet.
- **`HighInFlightRequests`:** `http_requests_in_flight` at 150 fires a warning with the summary "Too many in-flight requests (> 100)". The visible content is cut off after this case.

## Relationships
- `prometheus.alert-rules.root.yaml` and `prometheus.alert-rules.test.yaml` are neighbors in the graph. The header's run command names `prometheus.alert-rules.test.yaml`, and `rule_files` names `prometheus.alert-rules.yaml`. It is not shown how these relate to the `.root.` variants.
- The alert names, label sets and annotation text asserted here must match the rule definitions exactly. They are checked verbatim in `exp_labels` and `exp_annotations`.
- Some annotations mention `docker/crontab` and `GET /observability/health`.

## Notes
- The `HighErrorRate` and `HighP95Latency` cases deliberately use multiple routes. The header says these rules aggregate across series.
- Stale and never-succeeded cases rely on the `task` label. The stale case comments that after the 30-day lease retention, the row, and so its series, is reclaimed by a TTL index.
- The `ApiRestarting` description warns that each copy must be scraped as its own target, because a balancer sends each scrape to a different copy.
- The header comment mentions that the webhook rule joins sides whose labels differ. That test is not in the visible portion of the file.
