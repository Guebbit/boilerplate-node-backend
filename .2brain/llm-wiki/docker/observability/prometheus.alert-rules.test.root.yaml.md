---
source: docker/observability/prometheus.alert-rules.test.root.yaml
source_sha256: 8ddade2af941b4745b18af3b435fd213a98cb040067c3a8b15b58f3ff3cad533
context_sha256: e94e7b7fbfc61b56e05b769fdfc9a50fe59f016a618db56a45e282874def930c
generated_at: 2026-12-24T23:25:40.529887+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.alert-rules.test.root.yaml

## Purpose
A `promtool test rules` unit-test file for the Prometheus alert rules. It checks each alert with at least one firing case, plus quiet cases for the rules whose expressions are easy to get wrong. The header says the quiet cases cover error rate and p95 (they aggregate across series), the webhook rule (it joins sides with differing labels), and the stale-job rules (they read the `task` label). The header names the CI `alert-rules` job in `ci.yml` (under the workflows directory) as the runner.

## Key elements
- **`rule_files`**: loads `prometheus.alert-rules.yaml`. `evaluation_interval` is `1m`, and each test sets its own `interval` (`1m`, or `1d` for the stale-job test).
- **`tests`**: a list of cases. Each has `input_series` (synthetic series using expansion notation such as `0+15x20` or `1x10`) and `alert_rule_test` entries with `eval_time`, `alertname`, and `exp_alerts` (expected labels and annotations, or `[]` for quiet).
- **Alerts covered (visible in this excerpt)**:
  - `ApiDown` and `WorkerDown`: `up == 0` for the `api` and `worker` jobs, severity critical. Each has a quiet case.
  - `HeldJobsStuck`: driven by `queue_held_jobs_oldest_age_seconds`, per `channel`. It is quiet at 5m and fires at 20m. The series from the `api` and `worker` jobs produce a single alert labeled only by `channel`.
  - `ApiRestarting`: driven by `process_start_time_seconds` changing. It fires after repeated restarts. It stays quiet after a single restart ("one restart is a deploy").
  - `DependencyUnavailable`: driven by `dependency_up`. A database outage is critical. A queue outage is warning and takes a longer `for`. Another case is quiet: a short blip, or all dependencies serving.
  - `HighErrorRate`: driven by `http_requests_total`. It fires when 5xx responses are spread across routes and status codes. It is quiet when the traffic is 404, 401 or 429 (client errors) plus a trivial number of 500s.
  - `ScheduledJobNeverSucceeded`: based on `job_last_run_timestamp_seconds` with no success series. It fires at 90m and is quiet at 30m (grace hour). It is also quiet when a success series exists.
  - `ScheduledJobStale`: based on `job_last_success_timestamp_seconds`. It fires at 31 days, using daily samples.
  - `HighP95Latency`: driven by `http_request_duration_seconds_bucket` across two routes. It has a firing case and a quiet case.
  - `HighInFlightRequests`: driven by the `http_requests_in_flight` gauge at 150. It fires with severity warning.

## Relationships
- `prometheus.alert-rules.test.yaml` is the sibling test file. Its path is the one the header comment gives for running the tests. This `.root` file appears to be a variant of it.
- `prometheus.alert-rules.root.yaml` is the neighboring rules file. This file's `rule_files` entry names `prometheus.alert-rules.yaml` and not the `.root` variant, so the link between them is by naming only.

## Notes
- The `rule_files` path is relative to the test file, so promtool must find `prometheus.alert-rules.yaml` in the same directory.
- Expected annotations (`summary`, `description`) are matched exactly, so any wording change in a rule must be mirrored here.
- Some descriptions point to `docs/reference/ops.md#scheduled-jobs`, `docker/crontab` and `GET /observability/health`.
