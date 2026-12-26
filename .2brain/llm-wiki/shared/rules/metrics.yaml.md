---
source: shared/rules/metrics.yaml
source_sha256: 31a2714df9896913ae0b8cf951c0c13fa2f65b5f4c41140e7b6e669150a87a18
context_sha256: 5dd41d9926ebb3af1f6b46929117aaf0dedb6d5fb4428f8e16fc5a8a12e459c6
generated_at: 2026-12-24T23:28:30.429365+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/metrics.yaml

## Purpose
Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin can copy. Recording, `collect()` hooks and the registry remain in code. A module's own metrics stay in its own `metrics.ts`.

## Key elements
- Top-level `metrics:` map. Each key is the camelCase name of the constant the code uses, and each value has `name`, `kind`, `help`, and optionally `labelNames` and `buckets`.
- **HTTP**
  - `httpRequestsTotal`, `httpRequestErrorsTotal`: counters.
  - `httpRequestDuration`: histogram.
  - `httpInflightRequests`: gauge.
- **Database and queries**
  - `queryTimeoutsTotal`: counter for queries stopped at the server time limit (answered 503).
  - `databaseOperationDuration`: histogram, labelled by collection, operation and outcome.
- **Cache**
  - `cacheInvalidationFailuresTotal`: counter for invalidations that could not reach Redis.
  - `cacheRequestsTotal`: counter labelled `result` (hit, miss, stale, refresh).
- **Outbox**
  - `outboxEventsPublishedTotal`, `outboxEventsRetriedTotal`, `outboxEventsDeadTotal`: counters.
  - `outboxPendingEvents`: gauge.
- **Security and auth**
  - `securityEventsTotal`: counter labelled `event`.
  - `staleCredentialsTotal`: counter labelled `kind` and `reason`.
- **Queues**
  - `queueJobsDeadLetteredTotal`: counter labelled `queue`.
  - `queueHeldJobs`, `queueHeldJobsOldestAgeSeconds`: gauges labelled `channel`.
- **Rate limiting**
  - `rateLimitStoreFallbackTotal`: counter labelled `namespace`.
  - `rateLimitRefusalsTotal`: counter labelled `budget`.
- **Process**
  - `processUnhandledRejectionsTotal`: counter.
  - `processUptimeSeconds`, `nodejsHeapSizeLimitBytes`: gauges.
- **Crontab jobs** (all labelled `task`)
  - `jobLastSuccessTimestampSeconds`
  - `jobLastRunTimestampSeconds`
  - `jobStaleAfterSeconds`: `+Inf` for a job that opts out.

## Relationships
- `shared/rules/jobs.yaml` is the neighbour for the three `job_*` gauges. They are labelled per crontab job (`task`), and `job_stale_after_seconds` reports the staleness threshold for each job, with `+Inf` for jobs that opt out. This is presumably where jobs are defined, but the file does not say so directly.

## Notes
- The file is not read at boot. `npm run regenerate` writes `src/infrastructure/observability/metrics.generated.ts` from it.
- A counter's `name` must end in `_total`. Only histograms carry `buckets`, in the unit their name states (seconds here).
- The job gauges use the label `task` rather than `job`. The scrape already adds `job="api"`, and a clashing label would be renamed `exported_job`, which no rule would match.
- Renaming a `name` breaks the dashboards and alert rules written against it. The camelCase keys are the code-facing identifiers.
- Edit this file, then run `npm run regenerate`. Do not hand-edit the generated TypeScript.
