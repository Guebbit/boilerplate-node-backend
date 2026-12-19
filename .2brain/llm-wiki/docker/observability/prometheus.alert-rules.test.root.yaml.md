---
source: docker/observability/prometheus.alert-rules.test.root.yaml
generated_at: 2026-12-19T05:58:48.919191+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.alert-rules.test.root.yaml

## Purpose
Unit tests for the Prometheus alert rules, written for `promtool test rules`. The header comment says CI runs them in the `alert-rules` job of its CI workflow. Each alert gets a firing case. Rules whose expressions are easy to get wrong also get a quiet case: error rate and p95 (aggregate across series), the webhook rule (joins sides with differing labels), and the stale-job rules (read the `task` label).

## Key elements
- `rule_files`: loads `prometheus.alert-rules.yaml`. `evaluation_interval` is `1m`.
- `tests`: a list of cases. Each has an `interval`, synthetic `input_series`, and `alert_rule_test` entries (`eval_time`, `alertname`, `exp_alerts`).
- Alerts covered in the visible portion:
  - `ApiDown` and `WorkerDown`: fire when `up` is 0 (critical). They stay quiet when `up` is 1.
  - `HeldJobsStuck`: uses `queue_held_jobs_oldest_age_seconds` per `channel`. It is quiet at 5m and fires (critical) at 20m. The description refers to a 15-minute threshold.
  - `ApiRestarting`: fires on repeated `process_start_time_seconds` changes (critical). A single restart, treated as a deploy, stays quiet.
  - `DependencyUnavailable`: the `database` dependency gives critical and `queue` gives warning. It is quiet when all dependencies are up or the blip is shorter than the `for` duration.
  - `HighErrorRate`: fires on 5xx responses across routes (warning). It is quiet when only 4xx and 429 responses flood in.
  - `ScheduledJobNeverSucceeded`: a run series with no success series. It is quiet inside the grace hour and when a success series exists.
  - `ScheduledJobStale`: tested with a 1d interval and 31d eval time on `job_last_success_timestamp_seconds`.
  - `HighP95Latency`: fires from histogram buckets across routes. It is quiet when latency is low.
  - `HighInFlightRequests`: fires on `http_requests_in_flight` of 150 (warning).
- Each firing case asserts `exp_labels` (severity and identifying labels) and the exact `exp_annotations` summary and description text.

## Relationships
- `prometheus.alert-rules.root.yaml` and `prometheus.alert-rules.test.yaml` are the graph neighbors. This file's content matches the `prometheus.alert-rules.test.yaml` path named in its header comment. Its `rule_files` entry points at `prometheus.alert-rules.yaml`. I can't tell from this file alone how the `.root` variants relate to those.

## Notes
- Annotation text is asserted verbatim, so any wording change in the rules file breaks these tests.
- The header says to run `promtool test rules docker/observability/prometheus.alert-rules.test.yaml`. It names the non-`.root` path.
- Series values use promtool expansion notation (`0x10`, `0+15x20`, `1 1 0x10`).
- The stale-job test relies on a 30-day lease retention. The comment says the row and its series are reclaimed by a TTL index after that.
- Some alert descriptions point readers to `docker/crontab` and an ops reference doc for scheduled jobs.
